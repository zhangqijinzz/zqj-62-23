import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type {
  StreetArchive,
  MovingRecord,
  CityStory,
  IdentityCard,
  UserProfile,
  PackedItem,
  ItemRelation,
} from '@/types'
import { cityStories as initialCityStories } from '@/data/cityStories'

interface AppState {
  profile: UserProfile
  archives: StreetArchive[]
  movingRecords: MovingRecord[]
  currentPackingItems: PackedItem[]
  cityStories: CityStory[]
  identityCards: IdentityCard[]
  setProfile: (profile: UserProfile) => void
  addArchive: (archive: StreetArchive) => void
  removeArchive: (id: string) => void
  addMovingRecord: (record: MovingRecord) => void
  updateMovingRecord: (id: string, updates: Partial<MovingRecord>) => void
  addRelationToRecord: (recordId: string, relation: ItemRelation) => void
  setCurrentPackingItems: (items: PackedItem[]) => void
  unlockStory: (storyId: string) => void
  addIdentityCard: (card: IdentityCard) => void
  exportAllData: () => string
  importAllData: (json: string) => { success: boolean; message: string }
}

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      profile: {
        nickname: '流动少年',
        avatar: '🧑',
      },
      archives: [],
      movingRecords: [],
      currentPackingItems: [],
      cityStories: initialCityStories,
      identityCards: [],
      setProfile: (profile) => set({ profile }),
      addArchive: (archive) =>
        set((state) => ({ archives: [archive, ...state.archives] })),
      removeArchive: (id) =>
        set((state) => ({ archives: state.archives.filter((a) => a.id !== id) })),
      addMovingRecord: (record) =>
        set((state) => ({ movingRecords: [record, ...state.movingRecords] })),
      updateMovingRecord: (id, updates) =>
        set((state) => ({
          movingRecords: state.movingRecords.map((r) =>
            r.id === id ? { ...r, ...updates } : r,
          ),
        })),
      addRelationToRecord: (recordId, relation) =>
        set((state) => ({
          movingRecords: state.movingRecords.map((r) => {
            if (r.id !== recordId) return r
            const existingRelations = r.relations || []
            return {
              ...r,
              relations: [...existingRelations, relation],
            }
          }),
        })),
      setCurrentPackingItems: (items) => set({ currentPackingItems: items }),
      unlockStory: (storyId) =>
        set((state) => ({
          cityStories: state.cityStories.map((s) =>
            s.id === storyId ? { ...s, unlocked: true } : s,
          ),
        })),
      addIdentityCard: (card) =>
        set((state) => ({ identityCards: [card, ...state.identityCards] })),
      exportAllData: () => {
        const state = get()
        const data = {
          version: '1.1.0',
          exportedAt: new Date().toISOString(),
          profile: state.profile,
          archives: state.archives,
          movingRecords: state.movingRecords,
          cityStories: state.cityStories,
          identityCards: state.identityCards,
        }
        return JSON.stringify(data, null, 2)
      },
      importAllData: (json) => {
        try {
          const data = JSON.parse(json)
          if (!data || typeof data !== 'object') {
            return { success: false, message: '无效的数据格式' }
          }
          const newState: Partial<AppState> = {}
          if (data.profile) newState.profile = data.profile
          if (Array.isArray(data.archives)) newState.archives = data.archives
          if (Array.isArray(data.movingRecords)) {
            newState.movingRecords = data.movingRecords.map((r: MovingRecord) => ({
              ...r,
              relations: r.relations || [],
            }))
          }
          if (Array.isArray(data.cityStories)) newState.cityStories = data.cityStories
          if (Array.isArray(data.identityCards)) newState.identityCards = data.identityCards
          set(newState)
          return { success: true, message: '数据导入成功！' }
        } catch (e) {
          return { success: false, message: `导入失败：${(e as Error).message}` }
        }
      },
    }),
    {
      name: 'street-museum-storage',
    },
  ),
)
