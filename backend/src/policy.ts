import type { User } from '@prisma/client';
export const warning = (count: number) => count >= 2 ? 'RED' : count === 1 ? 'YELLOW' : 'NEUTRAL';
export const isManager = (u: Pick<User,'roleId'>) => u.roleId !== 'OFFICER';
export const studentScope = (u: Pick<User,'universityId'|'facultyId'>) => ({universityId:u.universityId, archivedAt:null, ...(u.facultyId ? {facultyId:u.facultyId} : {})});
export const csvCell = (v: unknown) => { let s=String(v ?? ''); if (/^[=+@\-\t\r\n]/.test(s)) s="'"+s; return '"'+s.replaceAll('"','""')+'"'; };
