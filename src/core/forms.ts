// Theo dõi biểu mẫu đang nhập dở: chỉ áp dụng bản cập nhật app khi không còn biểu mẫu nào chưa lưu.
import { useEffect, useSyncExternalStore } from 'react'
const dirty = new Set<string>()
const subs = new Set<() => void>()
const emit = () => subs.forEach((f) => f())
export const hasDirtyForms = () => dirty.size > 0
export const subscribeForms = (f: () => void) => { subs.add(f); return () => { subs.delete(f) } }
export function useDirtyForm(id: string, isDirty: boolean) {
  useEffect(() => {
    if (isDirty) dirty.add(id); else dirty.delete(id)
    emit()
    return () => { dirty.delete(id); emit() }
  }, [id, isDirty])
}
export const useHasDirtyForms = () => useSyncExternalStore(subscribeForms, hasDirtyForms)
