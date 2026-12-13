import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import Constants from 'expo-constants';
import { useTheme } from '@/theme/ThemeProvider';
import { alpha } from '@/theme/colors';
import { useAppStore } from '@/store/AppStore';
import { BackupError, BackupFile, backupFileName, serializeBackup } from '@/backup/format';
import { deleteSafetyCopy, pickBackupFile, readLatestSafetyCopy, saveBackupFile, writeSafetyCopy } from '@/backup/files';
import { LAST_BACKUP_FLAG, UNDO_WINDOW_MS, lastBackupLabel, needsBackupNudge, parseTimestamp } from '@/backup/status';
import { formatFullDate, formatTime } from '@/utils/time';
import { Icon, IconName } from './Icon';
import { BusyOverlay, InfoSheet } from './InfoSheet';
import { Text } from './Text';
import { useToast } from './Toast';

type Pending = { fileName: string; backup: BackupFile; warnings: string[] };
type Problem = { title: string; message: string; details: string[] };
type Undo = { uri: string; text: string; at: number };

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const appVersion = () => Constants.expoConfig?.version ?? '1.0.0';

function problemFrom(e: unknown, title: string): Problem {
  if (e instanceof BackupError) return { title, message: e.message, details: e.details };
  return { title, message: e instanceof Error ? e.message : String(e), details: [] };
}

/**
 * Settings > Local Data & Storage: JSON backup (export) and restore (import) of the SQLite data.
 *
 *  Backup  -> flush pending writes -> snapshot in one transaction -> JSON file -> system share sheet.
 *  Restore -> pick file -> validate (format, version, integrity checksum, every row) -> show what will be replaced ->
 *             confirm -> private safety copy of current data -> atomic replace -> reminders re-armed.
 *             If anything fails the database is untouched. "Undo restore" brings the previous data back for 24 h.
 */
export function BackupPanel() {
  const { colors } = useTheme();
  const toast = useToast();
  const { services, assignments, flushWrites, restoreBackup, success } = useAppStore();
  const [busy, setBusy] = useState<string | null>(null);
  const [lastAt, setLastAt] = useState<number | null>(null);
  const [pending, setPending] = useState<Pending | null>(null);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [undo, setUndo] = useState<Undo | null>(null);
  const [undoOpen, setUndoOpen] = useState(false);
  const alive = useRef(true);
  useEffect(() => () => { alive.current = false; }, []);

  const refreshStatus = useCallback(async () => {
    if (!services) return;
    const last = parseTimestamp(await services.settings.getFlag(LAST_BACKUP_FLAG));
    const copy = await readLatestSafetyCopy().catch(() => null);
    if (!alive.current) return;
    setLastAt(last);
    setUndo(copy && Date.now() - copy.at < UNDO_WINDOW_MS ? copy : null);
  }, [services]);
  useEffect(() => { refreshStatus().catch(() => {}); }, [refreshStatus]);

  // ---------------------------------------------------------------- backup
  const onBackup = async () => {
    if (!services || busy) return;
    setBusy('Preparing backup…');
    try {
      await flushWrites();
      const backup = await services.backup.createBackup(appVersion());
      const res = await saveBackupFile(serializeBackup(backup), backupFileName(new Date(backup.exportedAt)));
      if (res.kind === 'unavailable') {
        setProblem({ title: 'Sharing is not available', message: 'This device cannot open the share sheet, so the backup could not be saved.', details: [] });
        return;
      }
      await services.settings.setFlag(LAST_BACKUP_FLAG, String(backup.exportedAt));
      setLastAt(backup.exportedAt);
      success();
      toast.show(res.kind === 'downloaded' ? 'Backup downloaded' : `Backup ready · ${plural(backup.counts.assignments, 'assignment')}`, { icon: 'download' });
    } catch (e) {
      setProblem(problemFrom(e, "Couldn't create the backup"));
    } finally {
      if (alive.current) setBusy(null);
    }
  };

  // ---------------------------------------------------------------- restore
  const onRestore = async () => {
    if (!services || busy) return;
    setBusy('Opening file…');
    try {
      const picked = await pickBackupFile();
      if (!picked) return;
      setBusy('Checking backup…');
      const result = services.backup.validate(picked.text);
      if (!result.ok) {
        setProblem({ title: "This file can't be restored", message: result.error.message, details: result.error.details });
        return;
      }
      setPending({ fileName: picked.name, backup: result.backup, warnings: result.warnings });
    } catch (e) {
      setProblem(problemFrom(e, "Couldn't read the file"));
    } finally {
      if (alive.current) setBusy(null);
    }
  };

  const applyRestore = async (backup: BackupFile, opts: { safetyCopy: boolean; undoUri?: string }) => {
    if (!services) return;
    setBusy('Restoring…');
    try {
      await flushWrites();
      if (opts.safetyCopy) {
        // Native only. If the safety copy cannot be written the restore does not start.
        try {
          const current = await services.backup.createBackup(appVersion());
          writeSafetyCopy(serializeBackup(current));
        } catch (e) {
          throw new BackupError('restore_failed', "Couldn't save a safety copy first, so nothing was changed.", [e instanceof Error ? e.message : String(e)]);
        }
      }
      const summary = await restoreBackup(backup);
      if (opts.undoUri) deleteSafetyCopy(opts.undoUri);
      await refreshStatus();
      success();
      toast.show(opts.undoUri ? 'Previous data restored' : `Restored ${plural(summary.assignments, 'assignment')}`, { icon: 'check_circle' });
    } catch (e) {
      setProblem(problemFrom(e, "Couldn't restore"));
    } finally {
      if (alive.current) setBusy(null);
    }
  };

  const confirmRestore = () => {
    if (!pending) return;
    const p = pending;
    setPending(null);
    applyRestore(p.backup, { safetyCopy: true });
  };

  const confirmUndo = async () => {
    if (!undo) return;
    const u = undo;
    setUndoOpen(false);
    const checked = services?.backup.validate(u.text);
    if (!checked || !checked.ok) {
      setProblem({ title: "Can't undo", message: 'The saved copy of your previous data is damaged.', details: checked && !checked.ok ? checked.error.details : [] });
      return;
    }
    await applyRestore(checked.backup, { safetyCopy: false, undoUri: u.uri });
  };

  // ---------------------------------------------------------------- UI
  const nudge = needsBackupNudge(assignments.length, lastAt);
  const buttons: { label: string; sub: string; icon: IconName; tint: string; onPress: () => void }[] = [
    { label: 'Backup Data', sub: 'Save as JSON file', icon: 'download', tint: colors.primaryAccent, onPress: onBackup },
    { label: 'Restore Data', sub: 'Replace from JSON', icon: 'file_upload', tint: colors.secondary, onPress: onRestore },
  ];
  const b = pending?.backup;

  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        {buttons.map((x) => (
          <Pressable
            key={x.label}
            accessibilityRole="button"
            accessibilityLabel={`${x.label}. ${x.sub}`}
            accessibilityState={{ disabled: !!busy }}
            disabled={!!busy}
            onPress={x.onPress}
            style={({ pressed }) => ({ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 11, paddingHorizontal: 12, borderRadius: 10, backgroundColor: pressed ? colors.surfaceContainer : colors.surfaceContainerLowest, opacity: busy ? 0.6 : 1, transform: [{ scale: pressed ? 0.98 : 1 }] })}
          >
            <Icon name={x.icon} size={20} color={x.tint} />
            <View style={{ flexShrink: 1 }}>
              <Text variant="labelMd" weight="semibold">
                {x.label}
              </Text>
              <Text variant="labelSm" color="onSurfaceVariant" numberOfLines={1}>
                {x.sub}
              </Text>
            </View>
          </Pressable>
        ))}
      </View>

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, backgroundColor: nudge ? alpha(colors.secondaryContainer, 0.22) : 'transparent' }}>
        <Icon name={nudge ? 'info' : 'check_circle'} size={16} color={nudge ? colors.secondary : colors.tertiary} filled />
        <Text variant="labelSm" color="onSurfaceVariant" style={{ flex: 1 }}>
          {nudge ? `${lastAt == null ? "You haven't exported a backup yet" : `Last backup ${lastBackupLabel(lastAt).toLowerCase()}`}. Export one to keep your assignments safe.` : `Last backup: ${lastBackupLabel(lastAt)}`}
        </Text>
      </View>

      {undo ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Undo last restore"
          disabled={!!busy}
          onPress={() => setUndoOpen(true)}
          style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 10, paddingHorizontal: 14, borderRadius: 10, backgroundColor: pressed ? colors.surfaceContainer : colors.surfaceContainerLowest })}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Icon name="undo" size={18} color={colors.primaryAccent} />
            <View>
              <Text variant="labelMd" weight="semibold" color="primaryAccent">
                Undo last restore
              </Text>
              <Text variant="labelSm" color="onSurfaceVariant">
                Data from {formatFullDate(undo.at)}, {formatTime(undo.at)}
              </Text>
            </View>
          </View>
          <Icon name="chevron_right" size={18} color={colors.outline} />
        </Pressable>
      ) : null}

      <BusyOverlay visible={!!busy} message={busy ?? ''} />

      <InfoSheet
        visible={!!pending}
        title="Replace your data?"
        icon="warning"
        tone="danger"
        onClose={() => setPending(null)}
        actions={[
          { label: 'Replace my data', kind: 'danger', onPress: confirmRestore },
          { label: 'Cancel', kind: 'neutral', onPress: () => setPending(null) },
        ]}
      >
        {b ? (
          <>
            <Text variant="bodyMd" color="onSurfaceVariant">
              This will delete the {plural(assignments.length, 'assignment')} currently in the app and load the backup instead. A safety copy of your current data is kept so you can undo.
            </Text>
            <View style={{ padding: 14, borderRadius: 12, backgroundColor: colors.surfaceContainerLow, gap: 4 }}>
              <Text variant="labelMd" weight="semibold" numberOfLines={1}>
                {pending?.fileName}
              </Text>
              <Text variant="bodySm" color="onSurfaceVariant">
                Created {formatFullDate(b.exportedAt)}, {formatTime(b.exportedAt)} · app v{b.appVersion}
              </Text>
              <Text variant="bodySm" color="onSurfaceVariant">
                {plural(b.counts.assignments, 'assignment')} · {plural(b.counts.subjects, 'subject')} · {plural(b.counts.subtasks, 'subtask')}
              </Text>
            </View>
            {pending && pending.warnings.length ? (
              <View style={{ gap: 2 }}>
                {pending.warnings.map((w) => (
                  <Text key={w} variant="bodySm" color="onSurfaceVariant">
                    • {w}
                  </Text>
                ))}
              </View>
            ) : null}
          </>
        ) : null}
      </InfoSheet>

      <InfoSheet
        visible={undoOpen}
        title="Undo last restore?"
        icon="undo"
        onClose={() => setUndoOpen(false)}
        actions={[
          { label: 'Bring back my previous data', onPress: confirmUndo },
          { label: 'Cancel', kind: 'neutral', onPress: () => setUndoOpen(false) },
        ]}
      >
        <Text variant="bodyMd" color="onSurfaceVariant">
          This replaces what is on the device now with the data you had before the restore.
        </Text>
      </InfoSheet>

      <InfoSheet
        visible={!!problem}
        title={problem?.title ?? ''}
        icon="error"
        tone="danger"
        onClose={() => setProblem(null)}
        actions={[{ label: 'OK', kind: 'neutral', onPress: () => setProblem(null) }]}
      >
        {problem ? (
          <>
            <Text variant="bodyMd" color="onSurfaceVariant">
              {problem.message}
            </Text>
            {problem.details.length ? (
              <View style={{ padding: 12, borderRadius: 12, backgroundColor: colors.surfaceContainerLow, gap: 4 }}>
                {problem.details.map((d, i) => (
                  <Text key={i} variant="bodySm" color="onSurfaceVariant">
                    • {d}
                  </Text>
                ))}
              </View>
            ) : null}
          </>
        ) : null}
      </InfoSheet>
    </View>
  );
}
