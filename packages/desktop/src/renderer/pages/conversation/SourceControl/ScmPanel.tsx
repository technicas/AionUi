/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Changes panel — the Source Control component hosted in the project panel's
 * `changes` tab (see `formal/runtime/source-control.md` §前端).
 *
 * Lifecycle, and why it is the way it is: the subscription is **project-scoped,
 * not tab-scoped**. This component may be unmounted whenever the user switches to
 * the Files tab, so it must NOT unsubscribe on unmount — doing so would drop the
 * backend watch and the warm status on every tab click, making a switch back cost
 * a full recompute. Ownership of the subscription therefore sits with the store,
 * keyed by project id: mounting calls `openScmProject` (a no-op when the project
 * is already open) and nothing here ever closes it. Release happens on project
 * switch (the store's own guard) or reconnect.
 *
 * Refresh: besides backend pushes, the panel pulls on window focus. An external
 * editor writing a working-tree file — and editing `.gitignore` itself — produces
 * no `.git` event, so the backend watch cannot observe it; only this signal can
 * (source-control.md §三信号 ③).
 *
 * Layout: the body is a stack of collapsible/resizable sections (VS Code SCM
 * sidebar). Repositories and Changes are the two sections today; a future graph
 * section drops in as a third with no framework change (see `ScmSectionStack`).
 */

import { Button, Tooltip } from '@arco-design/web-react';
import {
  BranchTwo,
  Delete,
  FolderCode,
  FolderCodeOne,
  Plus,
  RightBranchOne,
  TreeList,
  Undo,
  ViewList,
} from '@icon-park/react';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import { useInRouterContext, useNavigate } from 'react-router-dom';

import type { TConversationWorktreeMeta } from '@/common/config/storage';
import type { ProjectDetailDto } from '@/common/types/project';
import { useCurrentConversation } from '../explorer/currentConversationStore';
import { usePreviewContext } from '../Preview';
import { discardAllTargets, ScmChangesView, stageAllTargets } from './ScmChangesView';
import { ScmSection, ScmSectionDivider } from './ScmSection';
import {
  diffAnchors,
  resourceKey,
  resourceName,
  type ScmActionKind,
  type ScmCreateWorktreeResult,
  type ScmRepository,
  type ScmResource,
} from './scmModel';
import { groupRepositories, type ScmRepoGroup } from './scmRepoTree';
import {
  fetchScmDiff,
  openScmProject,
  rediscoverRepos,
  rediscoverUntilPresent,
  refreshAllRepos,
  setSelectedRepo,
  useScm,
} from './scmStore';
import { initScmRuntime } from './scmTransport';
import {
  clearSectionHeight,
  openScmUi,
  setRepoWorktreesCollapsed,
  setScmViewMode,
  setSectionCollapsed,
  setSectionHeight,
  useScmUi,
  type ScmViewMode,
} from './scmUiStore';
import { type ScmActionReport, useScmActions } from './useScmActions';
import { CreateWorktreeModal, type CreateWorktreeIntent } from './worktreeUi/CreateWorktreeModal';
import { RemoveWorktreeModal } from './worktreeUi/RemoveWorktreeModal';
import { useScmWorktrees } from './worktreeUi/useScmWorktrees';
import { WorktreeBadge, WorktreeUsageBadge } from './worktreeUi/WorktreeBadges';
import {
  canManageWorktrees,
  classifyWorktreeUsage,
  resolveRepositoryPath,
  worktreeDisplayName,
} from './worktreeUi/worktreeModel';
import worktreeStyle from './worktreeUi/worktree.module.css';

/** Section ids — the persistence keys and the extensible section registry. */
const SECTION_REPOSITORIES = 'repositories';
const SECTION_CHANGES = 'changes';

/** Height of a section header row, in px (mirror of ScmSection's `h-24px`). Used to
 *  bound section body heights so at least one header row always stays on screen. */
const SECTION_HEADER_PX = 24;
/** Minimum body height a sized (bottom-anchored) section keeps when dragged small. */
const SECTION_MIN_BODY_PX = 40;
/** Default body height for a sized section when nothing is stored: a fraction of the
 *  panel height (the Changes section should open roomy, ~60%). */
const SECTION_DEFAULT_FRACTION = 0.6;

export type ScmPanelProps = {
  /** Owning project id — scopes the store's repositories + statuses. */
  projectId: string;
  /** Already-fetched project detail (ExplorerContainer's SWR data); used only to
   *  derive display paths for worktree tooltips/modals. */
  projectDetail?: ProjectDetailDto;
};

export type ScmNavigateToGuidState = {
  workspace: string;
  worktree: TConversationWorktreeMeta;
};

type ScmPanelBodyProps = ScmPanelProps & {
  /** Provided only when mounted inside a Router; the real app always has one. */
  onNavigateGuid?: (state: ScmNavigateToGuidState) => void;
};

/**
 * Entry component. The panel lives inside the Router in the real app, but many
 * unit tests render it bare — the router context is checked before calling
 * `useNavigate`, so a bare render stays functional (create/remove still work;
 * only "create and open session" navigation is unavailable).
 */
export const ScmPanel: React.FC<ScmPanelProps> = (props) => {
  const inRouter = useInRouterContext();
  return inRouter ? <RoutedScmPanel {...props} /> : <ScmPanelBody {...props} />;
};

const RoutedScmPanel: React.FC<ScmPanelProps> = (props) => {
  const navigate = useNavigate();
  const onNavigateGuid = useCallback(
    (state: ScmNavigateToGuidState) => {
      void navigate('/guid', { state });
    },
    [navigate]
  );
  return <ScmPanelBody {...props} onNavigateGuid={onNavigateGuid} />;
};

type WorktreeDialogState =
  | { kind: 'create'; primary: ScmRepository }
  | { kind: 'remove'; worktree: ScmRepository }
  | null;

const ScmPanelBody: React.FC<ScmPanelBodyProps> = ({ projectId, projectDetail, onNavigateGuid }) => {
  const { t } = useTranslation();
  const view = useScm();
  const ui = useScmUi();
  const actions = useScmActions();
  const worktreeApi = useScmWorktrees();
  const currentConversationId = useCurrentConversation();
  const [worktreeDialog, setWorktreeDialog] = useState<WorktreeDialogState>(null);
  // Cancel handle for the bounded re-discovery retry started after a worktree
  // create (P5-1738); the timer lives in the store, this ref lets the panel stop it.
  const worktreeRetryCancelRef = useRef<(() => void) | null>(null);
  const cancelWorktreeRetry = useCallback(() => {
    worktreeRetryCancelRef.current?.();
    worktreeRetryCancelRef.current = null;
  }, []);

  // Wire the WS runtime (idempotent) and declare the project. Deliberately no
  // cleanup for the subscriptions: unmount here means "tab switched", not "project
  // closed". The UI store is opened alongside so collapse/height/view-mode restore
  // for this project. A pending create-retry belongs to the previous project/panel
  // and is cancelled here.
  useEffect(() => {
    cancelWorktreeRetry();
    initScmRuntime();
    void openScmProject(projectId);
    openScmUi(projectId);
  }, [projectId, cancelWorktreeRetry]);

  // Stop the create-retry timer when the panel unmounts (no leaked re-lists).
  useEffect(() => cancelWorktreeRetry, [cancelWorktreeRetry]);

  // Focus refresh — the only signal that catches an external editor's write and a
  // `.gitignore` edit.
  useEffect(() => {
    const onFocus = (): void => {
      void refreshAllRepos();
    };
    window.addEventListener('focus', onFocus);
    return () => {
      window.removeEventListener('focus', onFocus);
    };
  }, []);

  // The repo whose changes the body shows. A stale or absent `selectedRepoId`
  // (default on open, or after the selected repo was removed) resolves to the first
  // repo — so the body never renders nothing while a repo exists. Undefined only
  // when there are no repos at all, which the guards below handle first.
  const selectedRepo = useMemo(
    () => view.repositories.find((r) => r.repo_id === view.selectedRepoId) ?? view.repositories[0],
    [view.repositories, view.selectedRepoId]
  );

  // Diff selection is scoped to the shown repo: only its rows are on screen, and a
  // repo switch clears `selectedResource` (see `setSelectedRepo`), so a resolved row
  // always belongs to `selectedRepo`. A whole-frame replace that drops the row
  // resolves to null and closes the diff.
  const selected = useMemo(() => {
    if (!selectedRepo || !view.selectedResource) return null;
    const resource = view.statuses[selectedRepo.repo_id]?.resources.find(
      (r) => resourceKey(r) === view.selectedResource
    );
    return resource ? { repo: selectedRepo, resource } : null;
  }, [selectedRepo, view.statuses, view.selectedResource]);

  const openCreateWorktree = useCallback((primary: ScmRepository) => {
    setWorktreeDialog({ kind: 'create', primary });
  }, []);
  const openRemoveWorktree = useCallback(
    (worktree: ScmRepository) => {
      setWorktreeDialog({ kind: 'remove', worktree });
      // On-open refresh (P5-1738): ask for a fresh dirty summary and let the store
      // write it back into the live repo the dialog reads. A failure keeps the
      // list-provided status — the backend still refuses a dirty removal.
      void worktreeApi.worktreeStatus(worktree.repo_id).catch(() => {});
    },
    [worktreeApi.worktreeStatus]
  );
  const closeWorktreeDialog = useCallback(() => setWorktreeDialog(null), []);
  const refreshReposForWorktree = useCallback(() => {
    cancelWorktreeRetry();
    void rediscoverRepos();
  }, [cancelWorktreeRetry]);

  const handleWorktreeCreated = useCallback(
    (result: ScmCreateWorktreeResult, intent: CreateWorktreeIntent) => {
      // The re-list can briefly lag the create reply: retry with backoff until the
      // new worktree appears, bounded and cancellable (P5-1738).
      cancelWorktreeRetry();
      worktreeRetryCancelRef.current = rediscoverUntilPresent({
        repoId: result.worktree?.repo_id,
        path: result.path,
      });
      if (intent !== 'create-and-open') return;
      const dialog = worktreeDialog;
      setWorktreeDialog(null);
      if (!dialog || dialog.kind !== 'create' || !onNavigateGuid) return;
      const primary = dialog.primary;
      const meta: TConversationWorktreeMeta = {
        name: result.name,
        branch: result.branch,
        repo_name: worktreeDisplayName(primary),
        primary_path: resolveRepositoryPath(primary, projectDetail),
        project_id: result.project_id ?? projectId,
        repository: primary.repo_id,
        from_ref: result.from_ref,
        path: result.path,
      };
      onNavigateGuid({ workspace: result.path, worktree: meta });
    },
    [cancelWorktreeRetry, onNavigateGuid, projectDetail, projectId, worktreeDialog]
  );

  const handleWorktreeRemoved = useCallback(() => {
    void rediscoverRepos();
  }, []);

  if (view.loadState === 'loading' && view.repositories.length === 0) {
    return <PanelNotice text={t('conversation.explorer.scm.loading')} />;
  }
  if (view.loadState === 'error') {
    return <PanelNotice text={t('conversation.explorer.scm.loadFailed')} />;
  }
  // No pe root of this project is a repository → say so, do not fabricate a repo.
  if (view.repositories.length === 0 || !selectedRepo) {
    return <PanelNotice text={t('conversation.explorer.scm.notARepository')} />;
  }

  const multiRepo = view.repositories.length > 1;

  const createDialog =
    worktreeDialog?.kind === 'create' ? (
      <CreateWorktreeModal
        visible
        projectId={projectId}
        primary={worktreeDialog.primary}
        existingWorktrees={view.repositories}
        primaryDisplayPath={resolveRepositoryPath(worktreeDialog.primary, projectDetail)}
        onCancel={closeWorktreeDialog}
        onCreated={handleWorktreeCreated}
        createWorktree={worktreeApi.createWorktree}
        onRefreshList={refreshReposForWorktree}
      />
    ) : null;

  // Read the LIVE repo from the view so the on-open `scm/worktreeStatus`
  // write-back (P5-1738) reaches the dialog; fall back to the clicked snapshot
  // while the repo is still listed (it always is, until removed).
  const removeDialogTarget =
    worktreeDialog?.kind === 'remove'
      ? (view.repositories.find((r) => r.repo_id === worktreeDialog.worktree.repo_id) ?? worktreeDialog.worktree)
      : null;
  const removeDialogPrimary =
    removeDialogTarget && removeDialogTarget.worktree_of
      ? view.repositories.find((r) => r.repo_id === removeDialogTarget.worktree_of)
      : undefined;
  const removeDialog = removeDialogTarget ? (
    <RemoveWorktreeModal
      visible
      worktree={removeDialogTarget}
      primaryName={removeDialogPrimary ? worktreeDisplayName(removeDialogPrimary) : undefined}
      path={resolveRepositoryPath(removeDialogTarget, projectDetail)}
      removeWorktree={worktreeApi.removeWorktree}
      onRemoved={handleWorktreeRemoved}
      onCancel={closeWorktreeDialog}
      onRefreshList={refreshReposForWorktree}
    />
  ) : null;

  return (
    <div data-scm-panel className='h-full flex flex-col min-h-0'>
      {/* Action-report banner. The bulk/view controls live on the Changes section
          header (VS Code parity — actions sit on the section they act on) and the
          refresh moved to the shared explorer top bar (scoped to the visible tab;
          on Changes it re-discovers repos AND re-pulls status), so this row exists
          only to surface an action report and collapses
          away entirely when there is none, leaving no empty toolbar strip on top.
          The report's secondary parts (a failed-file detail line, a retry button)
          are rare and wide, so they drop to their own full-width row underneath via
          `ActionReportExtras`; the common success case stays a single line. */}
      {actions.report && (
        <div className='flex-shrink-0 flex items-center gap-8px px-8px py-2px min-h-28px'>
          <ActionReportSummary report={actions.report} onDismiss={actions.clearReport} />
        </div>
      )}
      {actions.report && <ActionReportExtras report={actions.report} busy={actions.busy} onRetry={actions.retry} />}
      <ScmSectionStack
        view={view}
        ui={ui}
        selectedRepo={selectedRepo}
        multiRepo={multiRepo}
        onRepoSelect={setSelectedRepo}
        onAction={actions.run}
        busy={actions.busy}
        failedRowKeys={actions.report?.failedRowKeys ?? []}
        projectDetail={projectDetail}
        currentConversationId={currentConversationId}
        onCreateWorktree={openCreateWorktree}
        onRemoveWorktree={openRemoveWorktree}
      />
      {createDialog}
      {removeDialog}
      {/* Selecting a change opens its diff in the shared preview panel (a `'diff'`
          tab, reusing the same `openPreview` mechanism the file tree uses) rather
          than a fixed pane docked below this panel. Rendered as a hookless bridge
          so the fetch/open effect only exists while a row is selected and unmounts
          cleanly when it clears. */}
      {selected && (
        <ScmDiffPreviewBridge
          repoId={selected.repo.repo_id}
          staging={selected.repo.capabilities.staging}
          resource={selected.resource}
        />
      )}
    </div>
  );
};

/**
 * The section stack: the collapsible/resizable body of the panel below the header
 * bar. Renders the Repositories section (multi-repo only) and the Changes section,
 * with a drag divider between them. The Changes section always flexes to fill and
 * its header is `flex-shrink-0`, so it can never lose its header no matter how many
 * repos the list holds — the hard layout requirement.
 *
 * Extensible by construction: a future graph section is one more `ScmSection` +
 * divider in this stack; collapse/height persistence is already id-keyed in the UI
 * store, so no mechanism here is hard-wired to exactly two sections.
 */
const ScmSectionStack: React.FC<{
  view: ReturnType<typeof useScm>;
  ui: ReturnType<typeof useScmUi>;
  selectedRepo: ScmRepository;
  multiRepo: boolean;
  onRepoSelect: (repoId: string) => void;
  onAction: (action: ScmActionKind, repoId: string, resources: ScmResource[]) => void;
  busy: boolean;
  failedRowKeys: string[];
  projectDetail?: ProjectDetailDto;
  currentConversationId: string | null;
  onCreateWorktree: (primary: ScmRepository) => void;
  onRemoveWorktree: (worktree: ScmRepository) => void;
}> = ({
  view,
  ui,
  selectedRepo,
  multiRepo,
  onRepoSelect,
  onAction,
  busy,
  failedRowKeys,
  projectDetail,
  currentConversationId,
  onCreateWorktree,
  onRemoveWorktree,
}) => {
  const { t } = useTranslation();
  const reposCollapsed = ui.collapsed[SECTION_REPOSITORIES] === true;
  const changesCollapsed = ui.collapsed[SECTION_CHANGES] === true;

  // Measure the stack's own pixel height so a sized section can default to a fraction
  // of it and so drags can be clamped to "leave at least the other headers on screen".
  const stackRef = React.useRef<HTMLDivElement>(null);
  const [stackPx, setStackPx] = React.useState<number>(0);
  React.useLayoutEffect(() => {
    const el = stackRef.current;
    if (!el) return;
    setStackPx(el.clientHeight);
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) setStackPx(entry.contentRect.height);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Bottom-anchored stack model. Screen order is fixed (repositories on top, changes
  // below, a future graph further below). The FIRST open section is the "filler": it
  // flexes to take whatever space the sized sections below leave. Every other open
  // section keeps its own persisted body height and anchors from the bottom up. This
  // is what lets the Changes header be dragged all the way to full height (repositories
  // shrinks to just its header) or down to just its own header (repositories fills).
  const repoOpen = multiRepo && !reposCollapsed;
  // With only two sections today, the filler is repositories when it is open, else the
  // changes section fills. Generalizes to "first open section fills" when graph lands.
  const changesIsFiller = !repoOpen;

  // Body height a bottom-anchored (non-filler) section uses. Absent stored value ⇒ a
  // fraction of the panel. Always clamped so the filler above keeps at least its header
  // visible (min body) and so the sized body itself never collapses below a usable min.
  const sizedBodyHeight = (id: string): number => {
    const stored = ui.heights[id];
    const fallback = stackPx > 0 ? Math.round(stackPx * SECTION_DEFAULT_FRACTION) : 240;
    const desired = stored ?? fallback;
    // Reserve room above for the filler's header (and its own header is outside the body).
    const upperReserve = SECTION_HEADER_PX + SECTION_MIN_BODY_PX;
    const maxBody = stackPx > 0 ? Math.max(SECTION_MIN_BODY_PX, stackPx - upperReserve) : desired;
    return Math.max(SECTION_MIN_BODY_PX, Math.min(desired, maxBody));
  };

  // Dragging the divider above the Changes section: up (negative cumulative delta)
  // grows the Changes body, down shrinks it; the filler (repositories) absorbs the
  // inverse. `totalDeltaY` is measured from the drag start, so the base height is
  // captured once when the drag begins — reading `ui.heights` on every move would
  // hit the stale closure captured at pointerdown and drop all but the last step.
  const changesDragBase = React.useRef<number | null>(null);
  const onChangesDividerDrag = (totalDeltaY: number): void => {
    changesDragBase.current ??= ui.heights[SECTION_CHANGES] ?? sizedBodyHeight(SECTION_CHANGES);
    setSectionHeight(SECTION_CHANGES, changesDragBase.current - totalDeltaY);
  };
  const onChangesDividerDragEnd = (): void => {
    changesDragBase.current = null;
  };

  const viewMode: ScmViewMode = ui.viewMode;
  const changesStatus = view.statuses[selectedRepo.repo_id];
  const stageTargets = stageAllTargets(changesStatus, selectedRepo.capabilities.staging);
  const discardTargets = discardAllTargets(changesStatus, selectedRepo.capabilities.staging);

  const changesActions = (
    <ChangesHeaderActions
      mode={viewMode}
      onChangeMode={setScmViewMode}
      stageTargets={stageTargets}
      discardTargets={discardTargets}
      busy={busy}
      onStageAll={() => onAction('stage', selectedRepo.repo_id, stageTargets)}
      onDiscardAll={() => onAction('discard', selectedRepo.repo_id, discardTargets)}
      canCreateWorktree={!multiRepo && canManageWorktrees(selectedRepo.capabilities)}
      onCreateWorktree={() => onCreateWorktree(selectedRepo)}
    />
  );

  const changesBody = (
    <div className='flex-1 min-h-0 overflow-auto ps-4px pe-4px pb-8px'>
      <ScmChangesView
        repo={selectedRepo}
        status={view.statuses[selectedRepo.repo_id]}
        selectedKey={view.selectedResource}
        onAction={onAction}
        busy={busy}
        failedRowKeys={failedRowKeys}
        viewMode={viewMode}
        treeExpanded={ui.treeExpanded}
      />
    </div>
  );

  return (
    <div data-scm-section-stack ref={stackRef} className='flex-1 min-h-0 flex flex-col'>
      {multiRepo && (
        <div
          data-scm-section-slot={SECTION_REPOSITORIES}
          // Repositories is the filler when open (flex-1); when collapsed it is just
          // its header (flex-shrink-0). It never carries a stored height — it always
          // takes the space the sized sections below leave.
          className={repoOpen ? 'flex-1 min-h-0 flex flex-col' : 'flex-shrink-0 flex flex-col'}
        >
          <ScmSection
            id={SECTION_REPOSITORIES}
            title={t('conversation.explorer.scm.sections.repositories')}
            collapsed={reposCollapsed}
            onToggleCollapsed={() => setSectionCollapsed(SECTION_REPOSITORIES, !reposCollapsed)}
          >
            <div className='flex-1 min-h-0 overflow-auto'>
              <RepoList
                repositories={view.repositories}
                selectedRepoId={selectedRepo.repo_id}
                onSelect={onRepoSelect}
                collapsedParents={ui.repoCollapsed}
                onToggleParent={setRepoWorktreesCollapsed}
                projectDetail={projectDetail}
                currentConversationId={currentConversationId}
                onCreateWorktree={onCreateWorktree}
                onRemoveWorktree={onRemoveWorktree}
              />
            </div>
          </ScmSection>
        </div>
      )}
      {/* Divider above Changes: only meaningful when the section above it (repositories)
          is open and Changes is sized (not itself the filler / not collapsed). */}
      {repoOpen && !changesCollapsed && (
        <ScmSectionDivider
          onDrag={onChangesDividerDrag}
          onDragEnd={onChangesDividerDragEnd}
          onDoubleReset={() => clearSectionHeight(SECTION_CHANGES)}
        />
      )}
      <div
        data-scm-section-slot={SECTION_CHANGES}
        // Changes fills only when it is the first open section (repositories collapsed
        // or single-repo); otherwise it is bottom-anchored at its stored/derived height.
        // Collapsed ⇒ just its header.
        className={
          changesIsFiller && !changesCollapsed ? 'flex-1 min-h-0 flex flex-col' : 'flex-shrink-0 flex flex-col'
        }
        style={
          changesIsFiller || changesCollapsed
            ? undefined
            : { height: SECTION_HEADER_PX + sizedBodyHeight(SECTION_CHANGES) }
        }
      >
        <ScmSection
          id={SECTION_CHANGES}
          title={t('conversation.explorer.scm.sections.changes')}
          collapsed={changesCollapsed}
          onToggleCollapsed={() => setSectionCollapsed(SECTION_CHANGES, !changesCollapsed)}
          actions={changesActions}
        >
          {changesBody}
        </ScmSection>
      </div>
    </div>
  );
};

/**
 * The Changes section header's action cluster (VS Code parity — the actions sit on
 * the section they act on, not on a separate top toolbar): stage-all, refresh, and
 * the view-as-tree/list toggle, in that right-to-left importance order. Stage-all
 * only appears when there is something to stage; refresh acts on every repo.
 * `stopPropagation` keeps a click on any action from also toggling the section's
 * collapse (the header row owns that click otherwise).
 */
const ChangesHeaderActions: React.FC<{
  mode: ScmViewMode;
  onChangeMode: (mode: ScmViewMode) => void;
  stageTargets: ScmResource[];
  discardTargets: ScmResource[];
  busy: boolean;
  onStageAll: () => void;
  onDiscardAll: () => void;
  canCreateWorktree: boolean;
  onCreateWorktree: () => void;
}> = ({
  mode,
  onChangeMode,
  stageTargets,
  discardTargets,
  busy,
  onStageAll,
  onDiscardAll,
  canCreateWorktree,
  onCreateWorktree,
}) => {
  const { t } = useTranslation();
  return (
    <>
      {canCreateWorktree && (
        <Tooltip content={t('conversation.explorer.scm.worktrees.headerAction')} mini position='br'>
          <Button
            type='text'
            size='mini'
            data-scm-worktree-new
            className='flex-shrink-0'
            icon={<RightBranchOne theme='outline' size='14' />}
            aria-label={t('conversation.explorer.scm.worktrees.headerAction')}
            onClick={onCreateWorktree}
          />
        </Tooltip>
      )}
      {discardTargets.length > 0 && (
        <Tooltip content={t('conversation.explorer.scm.actions.discard')} mini position='br'>
          <Button
            type='text'
            size='mini'
            disabled={busy}
            data-scm-header-discard-all
            className='flex-shrink-0'
            icon={<Undo theme='outline' size='14' />}
            aria-label={t('conversation.explorer.scm.actions.discard')}
            onClick={onDiscardAll}
          />
        </Tooltip>
      )}
      {stageTargets.length > 0 && (
        <Tooltip content={t('conversation.explorer.scm.actions.stageAll')} mini position='br'>
          <Button
            type='text'
            size='mini'
            disabled={busy}
            data-scm-header-stage-all
            className='flex-shrink-0'
            icon={<Plus theme='outline' size='14' />}
            aria-label={t('conversation.explorer.scm.actions.stageAll')}
            onClick={onStageAll}
          />
        </Tooltip>
      )}
      <ViewModeToggle mode={mode} onChange={onChangeMode} />
    </>
  );
};

/**
 * The Changes section header's view-as-tree / view-as-list toggle (VS Code parity).
 * A single button that flips to the other mode; the icon shows the mode it switches
 * TO, matching VS Code's toolbar affordance.
 */
const ViewModeToggle: React.FC<{ mode: ScmViewMode; onChange: (mode: ScmViewMode) => void }> = ({ mode, onChange }) => {
  const { t } = useTranslation();
  const next: ScmViewMode = mode === 'tree' ? 'list' : 'tree';
  const label = t(next === 'tree' ? 'conversation.explorer.scm.viewAsTree' : 'conversation.explorer.scm.viewAsList');
  return (
    <Tooltip content={label} mini position='br'>
      <Button
        type='text'
        size='mini'
        data-scm-view-toggle={mode}
        className='flex-shrink-0'
        icon={next === 'tree' ? <TreeList theme='outline' size='14' /> : <ViewList theme='outline' size='14' />}
        aria-label={label}
        onClick={() => onChange(next)}
      />
    </Tooltip>
  );
};

/**
 * Bridges a selected change to the shared preview panel: on selection (or when the
 * selected row's staged/working identity changes) it fetches the unified diff and
 * hands it to `openPreview` as a `'diff'` tab, exactly the mechanism the file tree
 * uses for file previews — the diff no longer lives in a pane docked under this
 * panel. Renders nothing itself.
 *
 * A per-effect `cancelled` flag guards the async fetch: rapid row switches must not
 * let a slow earlier response open a stale tab over the newer one. Binary/empty
 * diffs carry no patch to render, so they open a short notice as plain text instead
 * of a blank diff view — the panel still "唤起" a preview for every click. Fetch
 * failures are swallowed here (the row stays selected, no tab opens); surfacing them
 * belongs to the action-report path, not this passive bridge.
 */
const ScmDiffPreviewBridge: React.FC<{
  repoId: string;
  staging: boolean;
  resource: ScmResource;
}> = ({ repoId, staging, resource }) => {
  const { t } = useTranslation();
  const { openPreview } = usePreviewContext();
  const name = resourceName(resource);
  const { pe_id: peId, relative_path: relativePath } = resource.file;
  const { from, to } = diffAnchors(resource, staging);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const result = await fetchScmDiff({
          repository: repoId,
          file: { pe_id: peId, relative_path: relativePath },
          from,
          to,
        });
        if (cancelled) return;
        const body =
          result.binary === true
            ? t('conversation.explorer.scm.diff.binary')
            : result.patch && result.patch.length > 0
              ? result.patch
              : t('conversation.explorer.scm.diff.empty');
        openPreview(body, 'diff', { file_name: name, title: name });
      } catch {
        // Passive bridge: a failed diff fetch leaves the selection intact and opens
        // nothing. Error surfacing is the action-report path's job, not this effect's.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [repoId, peId, relativePath, from, to, name, openPreview, t]);

  return null;
};

/** Left indent (px) applied to a nested worktree row so it reads as a child of its
 *  primary, matching the tree view's step. */
const REPO_WORKTREE_INDENT = 16;

type RepoRowUsage = ReturnType<typeof classifyWorktreeUsage>;

const RepoRow: React.FC<{
  repo: ScmRepository;
  isSelected: boolean;
  onSelect: (repoId: string) => void;
  indent?: number;
  leading?: React.ReactNode;
  /** Text badges rendered before the name (worktree / usage). */
  badges?: React.ReactNode;
  /** Trailing actions rendered after the branch (worktree remove). */
  actions?: React.ReactNode;
  /** Row main button accessible label / title (full display path when known). */
  selectLabel: string;
  title?: string;
}> = ({ repo, isSelected, onSelect, indent = 0, leading, badges, actions, selectLabel, title }) => {
  // Outer container carries the stable item id; the selectable main area is a
  // native button so trailing action buttons are siblings, never nested buttons.
  return (
    <div
      data-scm-repo-item={repo.repo_id}
      title={title}
      className={`group flex items-center gap-4px px-8px py-3px rd-4px hover:bg-2 min-w-0 ${isSelected ? 'bg-2' : ''}`}
      style={indent ? { paddingInlineStart: 8 + indent } : undefined}
    >
      {leading}
      <button
        type='button'
        aria-current={isSelected ? 'true' : undefined}
        aria-label={selectLabel}
        onClick={() => onSelect(repo.repo_id)}
        className='flex-1 min-w-0 flex items-center gap-4px bg-transparent border-none p-0 cursor-pointer text-start'
      >
        {badges}
        <span className='flex-1 min-w-0 overflow-hidden text-ellipsis whitespace-nowrap text-13px text-t-primary'>
          {repo.pe_name || repo.label}
        </span>
      </button>
      {/* Branch info is pinned to the right of the row, the branch name preceded
          by a branch glyph. Rendered only when a head name is known — a
          detached/unknown head shows nothing rather than a lone icon. */}
      {repo.head?.name && (
        <span className='ms-auto flex items-center gap-2px min-w-0 max-w-[45%] flex-shrink text-t-tertiary text-12px'>
          <BranchTwo theme='outline' size='12' className='flex-shrink-0' />
          <span className='overflow-hidden text-ellipsis whitespace-nowrap'>{repo.head.name}</span>
        </span>
      )}
      {actions}
    </div>
  );
};

/** The worktree remove icon button. Disabled (aria-disabled, not native disabled)
 *  while a conversation is using the worktree; the tooltip and aria-label explain
 *  why and the click does not open the modal. */
const WorktreeRemoveButton: React.FC<{
  repo: ScmRepository;
  usage: RepoRowUsage;
  onRemove: (worktree: ScmRepository) => void;
}> = ({ repo, usage, onRemove }) => {
  const { t } = useTranslation();
  const name = worktreeDisplayName(repo);
  const disabled = usage.usage !== 'none';
  const reason =
    usage.usage === 'current'
      ? t('conversation.explorer.scm.worktrees.currentTooltip')
      : usage.usage === 'in-use'
        ? t('conversation.explorer.scm.worktrees.inUseTooltip', { count: usage.count })
        : t('conversation.explorer.scm.worktrees.removeTooltip');
  return (
    <Tooltip content={reason} mini position='bl'>
      <Button
        type='text'
        size='mini'
        data-scm-worktree-remove={repo.repo_id}
        className={`${worktreeStyle.rowRemove}`}
        aria-label={
          disabled
            ? usage.usage === 'current'
              ? t('conversation.explorer.scm.worktrees.removeDisabledCurrent')
              : t('conversation.explorer.scm.worktrees.removeDisabledInUse', { count: usage.count })
            : t('conversation.explorer.scm.worktrees.removeAria', { name })
        }
        aria-disabled={disabled ? 'true' : undefined}
        icon={<Delete theme='outline' size='12' aria-hidden='true' />}
        onClick={(e) => {
          e.stopPropagation();
          if (disabled) return;
          onRemove(repo);
        }}
      />
    </Tooltip>
  );
};

/** Badges + aria label shared by nested and orphan worktree rows. */
const worktreeRowBits = (
  repo: ScmRepository,
  usage: RepoRowUsage,
  t: TFunction
): { badges: React.ReactNode; selectLabel: string } => {
  const name = worktreeDisplayName(repo);
  const usageLabel =
    usage.usage === 'current'
      ? t('conversation.explorer.scm.worktrees.currentBadge')
      : usage.usage === 'in-use'
        ? t('conversation.explorer.scm.worktrees.inUseBadge')
        : undefined;
  const badges = (
    <>
      <WorktreeBadge />
      {usage.usage !== 'none' && <WorktreeUsageBadge usage={usage.usage} />}
    </>
  );
  const selectLabel = [
    t('conversation.explorer.scm.worktrees.selectAria', { name }),
    t('conversation.explorer.scm.worktrees.badge'),
    usageLabel,
  ]
    .filter(Boolean)
    .join(' · ');
  return { badges, selectLabel };
};

/**
 * Repository switcher, shown only for a multi-repo project. Rows come from
 * `groupRepositories`, which folds linked worktrees under the primary they name
 * (VS Code REPOSITORIES parity); a worktree whose primary is out of view is shown
 * flat with a worktree badge. A primary that has worktrees gets an expand/collapse
 * chevron whose state persists per project.
 */
const RepoList: React.FC<{
  repositories: ScmRepository[];
  selectedRepoId: string;
  onSelect: (repoId: string) => void;
  /** Primary repo ids whose worktree children are currently collapsed. */
  collapsedParents: string[];
  onToggleParent: (repoId: string, collapsed: boolean) => void;
  projectDetail?: ProjectDetailDto;
  currentConversationId: string | null;
  onCreateWorktree: (primary: ScmRepository) => void;
  onRemoveWorktree: (worktree: ScmRepository) => void;
}> = ({
  repositories,
  selectedRepoId,
  onSelect,
  collapsedParents,
  onToggleParent,
  projectDetail,
  currentConversationId,
  onCreateWorktree,
  onRemoveWorktree,
}) => {
  const { t } = useTranslation();
  const groups = useMemo(() => groupRepositories(repositories), [repositories]);
  const collapsed = useMemo(() => new Set(collapsedParents), [collapsedParents]);
  const labels = {
    worktree: t('conversation.explorer.scm.worktree'),
    expand: t('conversation.explorer.scm.expandWorktrees'),
    collapse: t('conversation.explorer.scm.collapseWorktrees'),
  };

  return (
    <div data-scm-repo-list className='flex flex-col gap-1px px-4px py-4px border-b border-[var(--bg-3)]'>
      {groups.map((group) => (
        <RepoGroupRows
          key={group.repo.repo_id}
          group={group}
          selectedRepoId={selectedRepoId}
          onSelect={onSelect}
          isCollapsed={collapsed.has(group.repo.repo_id)}
          onToggleParent={onToggleParent}
          labels={labels}
          projectDetail={projectDetail}
          currentConversationId={currentConversationId}
          onCreateWorktree={onCreateWorktree}
          onRemoveWorktree={onRemoveWorktree}
        />
      ))}
    </div>
  );
};

const RepoGroupRows: React.FC<{
  group: ScmRepoGroup;
  selectedRepoId: string;
  onSelect: (repoId: string) => void;
  isCollapsed: boolean;
  onToggleParent: (repoId: string, collapsed: boolean) => void;
  labels: { worktree: string; expand: string; collapse: string };
  projectDetail?: ProjectDetailDto;
  currentConversationId: string | null;
  onCreateWorktree: (primary: ScmRepository) => void;
  onRemoveWorktree: (worktree: ScmRepository) => void;
}> = ({
  group,
  selectedRepoId,
  onSelect,
  isCollapsed,
  onToggleParent,
  labels,
  projectDetail,
  currentConversationId,
  onCreateWorktree,
  onRemoveWorktree,
}) => {
  const { t } = useTranslation();

  if (group.kind === 'orphanWorktree') {
    const wt = group.repo;
    const usage = classifyWorktreeUsage(wt, currentConversationId);
    const { badges, selectLabel } = worktreeRowBits(wt, usage, t);
    const canManage = canManageWorktrees(wt.capabilities);
    return (
      <RepoRow
        repo={wt}
        isSelected={wt.repo_id === selectedRepoId}
        onSelect={onSelect}
        title={resolveRepositoryPath(wt, projectDetail)}
        badges={badges}
        selectLabel={selectLabel}
        actions={canManage ? <WorktreeRemoveButton repo={wt} usage={usage} onRemove={onRemoveWorktree} /> : undefined}
      />
    );
  }

  const primary = group.repo;
  const hasWorktrees = group.worktrees.length > 0;
  const RepoIcon = isCollapsed ? FolderCode : FolderCodeOne;
  const primaryName = worktreeDisplayName(primary);
  const canManage = canManageWorktrees(primary.capabilities);
  return (
    <>
      <RepoRow
        repo={primary}
        isSelected={primary.repo_id === selectedRepoId}
        onSelect={onSelect}
        title={resolveRepositoryPath(primary, projectDetail)}
        selectLabel={t('conversation.explorer.scm.worktrees.selectAria', { name: primaryName })}
        leading={
          hasWorktrees ? (
            <button
              type='button'
              data-scm-repo-toggle={primary.repo_id}
              aria-expanded={!isCollapsed}
              aria-label={isCollapsed ? labels.expand : labels.collapse}
              onClick={(e) => {
                e.stopPropagation();
                onToggleParent(primary.repo_id, !isCollapsed);
              }}
              className='flex-shrink-0 flex items-center justify-center w-14px h-14px text-t-tertiary hover:text-t-primary bg-transparent border-none p-0 cursor-pointer'
            >
              <RepoIcon theme='outline' size='12' />
            </button>
          ) : (
            // A non-expandable repo (no worktrees) still occupies the same 14px leading
            // slot the toggle would, so its name aligns with expandable rows instead of
            // shifting a glyph-width to the left.
            <span
              data-scm-repo-glyph={primary.repo_id}
              className='flex-shrink-0 flex items-center justify-center w-14px h-14px text-t-tertiary'
            >
              <FolderCode theme='outline' size='12' />
            </span>
          )
        }
      />
      {!isCollapsed &&
        group.worktrees.map((wt) => {
          const usage = classifyWorktreeUsage(wt, currentConversationId);
          const { badges, selectLabel } = worktreeRowBits(wt, usage, t);
          return (
            <RepoRow
              key={wt.repo_id}
              repo={wt}
              isSelected={wt.repo_id === selectedRepoId}
              onSelect={onSelect}
              indent={REPO_WORKTREE_INDENT}
              title={resolveRepositoryPath(wt, projectDetail)}
              badges={badges}
              selectLabel={selectLabel}
              actions={
                canManageWorktrees(wt.capabilities) ? (
                  <WorktreeRemoveButton repo={wt} usage={usage} onRemove={onRemoveWorktree} />
                ) : undefined
              }
            />
          );
        })}
      {!isCollapsed && canManage && (
        <button
          type='button'
          data-scm-worktree-add={primary.repo_id}
          aria-label={t('conversation.explorer.scm.worktrees.addRowAria', { repo: primaryName })}
          onClick={() => onCreateWorktree(primary)}
          className={`${worktreeStyle.addRow} ps-[30px]`}
        >
          <Plus theme='outline' size='12' aria-hidden='true' />
          <span className='overflow-hidden text-ellipsis whitespace-nowrap'>
            {t('conversation.explorer.scm.worktrees.addRow')}
          </span>
        </button>
      )}
    </>
  );
};

const reportToneClass = (tone: ScmActionReport['tone']): string =>
  tone === 'success' ? 'text-success' : tone === 'warning' ? 'text-warning' : 'text-danger';

/**
 * The action outcome's one-line summary, living inline in the header row to the
 * left of the refresh button. Tone carries the distinction that matters: a
 * `warning` means the action **partly happened** (message states counts, never
 * "failed"), while `error` means nothing happened. Only the message and its
 * dismiss control belong here — the detail and retry are wide/rare and go to
 * `ActionReportExtras` so this stays one line. `data-scm-report` stays on this
 * node so existing selectors keep resolving the report by tone.
 */
const ActionReportSummary: React.FC<{
  report: ScmActionReport;
  onDismiss: () => void;
}> = ({ report, onDismiss }) => {
  const { t } = useTranslation();
  return (
    <div data-scm-report={report.tone} className='flex-1 min-w-0 flex items-center gap-4px text-12px'>
      <span className={`flex-1 min-w-0 truncate ${reportToneClass(report.tone)}`}>{report.message}</span>
      <Button type='text' size='mini' className='flex-shrink-0' aria-label={t('common.close')} onClick={onDismiss}>
        ×
      </Button>
    </div>
  );
};

/**
 * The report's secondary parts — a failed-file detail line and a retry button —
 * on their own full-width row below the header. Renders nothing when neither is
 * present (the common success case), so the summary stays a single line up top.
 * Retry appears only when trying again could actually succeed.
 */
const ActionReportExtras: React.FC<{
  report: ScmActionReport;
  /** Disables retry while another action is in flight (parity with row/bulk buttons). */
  busy: boolean;
  onRetry: () => void;
}> = ({ report, busy, onRetry }) => {
  const { t } = useTranslation();
  if (!report.detail && !report.retryable) return null;
  return (
    <div className='flex-shrink-0 flex items-start gap-4px px-8px py-4px text-12px border-b border-[var(--bg-3)]'>
      {report.detail && <div className='flex-1 min-w-0 text-t-tertiary break-all'>{report.detail}</div>}
      {report.retryable && (
        <Button type='text' size='mini' data-scm-retry disabled={busy} onClick={onRetry}>
          {t('conversation.explorer.scm.actions.retry')}
        </Button>
      )}
    </div>
  );
};

const PanelNotice: React.FC<{ text: string }> = ({ text }) => (
  <div className='h-full flex items-center justify-center px-16px text-center text-t-secondary text-13px'>{text}</div>
);
