import {describe,it,expect} from 'vitest';
import {warning,studentScope,csvCell} from '../src/policy.js';
describe('Ogohlantirish va ruxsat qoidalari',()=>{
 it('faqat hisoblangan tasdiqlangan holatlarni belgilaydi',()=>{expect([0,1,2,10].map(warning)).toEqual(['NEUTRAL','YELLOW','RED','RED']);});
 it('fakultet va universitet filtrlarini birga saqlaydi',()=>{expect(studentScope({universityId:'a',facultyId:'b'})).toEqual({universityId:'a',facultyId:'b',archivedAt:null});expect(studentScope({universityId:'a',facultyId:null})).toEqual({universityId:'a',archivedAt:null});});
 it('CSV formula bajarilishini cheklaydi',()=>{expect(csvCell('=1+1')).toBe('"\'=1+1"');expect(csvCell('a"b')).toBe('"a""b"');expect(csvCell('@SUM(1)')).toBe('"\'@SUM(1)"');});
});
