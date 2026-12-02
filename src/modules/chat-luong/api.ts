// QC. API /api/sx/qc. Bảng sx_qc.
import { sx } from '../../core/sx-api'
export const listQc = () => sx.list('qc')
export const createQc = (body: unknown) => sx.create('qc', body)
