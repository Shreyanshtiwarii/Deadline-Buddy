import type { Db } from '@/db/types';
import { AssignmentService } from './assignmentService';
import { BackupService } from './backupService';
import { DatabaseInfoService } from './databaseInfoService';
import { SettingsService } from './settingsService';
import { SubjectService } from './subjectService';

export interface Services {
  db: Db;
  assignments: AssignmentService;
  subjects: SubjectService;
  settings: SettingsService;
  info: DatabaseInfoService;
  backup: BackupService;
}

export function createServices(db: Db): Services {
  return {
    db,
    assignments: new AssignmentService(db),
    subjects: new SubjectService(db),
    settings: new SettingsService(db),
    info: new DatabaseInfoService(db),
    backup: new BackupService(db),
  };
}

export { AssignmentService, BackupService, DatabaseInfoService, SettingsService, SubjectService };
