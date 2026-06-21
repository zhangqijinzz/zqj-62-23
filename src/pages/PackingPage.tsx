import { useState, useMemo, useCallback, useRef, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Link } from 'react-router-dom'
import {
  Package,
  RotateCcw,
  Clock,
  CheckCircle2,
  X,
  Sparkles,
  Link2,
  ChevronRight,
  Pencil,
  Save,
  Lightbulb,
} from 'lucide-react'
import PageWrapper from '@/components/PageWrapper'
import Tape from '@/components/Tape'
import { useAppStore } from '@/store/useAppStore'
import { packingItemTemplates } from '@/data/packingItems'
import {
  recommendRelatedItem,
  getRelationTypeSuggestions,
  getRelationPrompt,
} from '@/utils/itemRelations'
import type {
  PackedItem,
  PackingItemTemplate,
  ItemSize,
  ItemRelation,
  RelationType,
} from '@/types'

const GRID_SIZE = 6
const sizeMap: Record<ItemSize, { w: number; h: number }> = {
  small: { w: 1, h: 1 },
  medium: { w: 2, h: 1 },
  large: { w: 2, h: 2 },
}

const sizeLabel: Record<ItemSize, string> = {
  small: '小',
  medium: '中',
  large: '大',
}

const RELATION_TYPES: RelationType[] = [
  '同属一个人',
  '来自同一个家',
  '同一段回忆',
  '经常一起用',
  '先后使用',
  '其他',
]

export default function PackingPage() {
  const [grid, setGrid] = useState<(PackedItem | null)[][]>(
    Array(GRID_SIZE).fill(null).map(() => Array(GRID_SIZE).fill(null)),
  )
  const [selectedItem, setSelectedItem] = useState<PackingItemTemplate | null>(null)
  const [currentMemory, setCurrentMemory] = useState<{
    itemId: string
    itemName: string
    story: string
    emoji: string
    isEditing: boolean
  } | null>(null)
  const [editingStory, setEditingStory] = useState('')
  const [showSuccess, setShowSuccess] = useState(false)
  const [relations, setRelations] = useState<ItemRelation[]>([])
  const [lastPackedItem, setLastPackedItem] = useState<PackedItem | null>(null)

  const [relationSuggestion, setRelationSuggestion] = useState<{
    fromItem: PackedItem
    suggestedItem: PackingItemTemplate
    suggestedType: RelationType
    prompt: string
  } | null>(null)

  const [relationEditor, setRelationEditor] = useState<{
    fromItem: PackedItem
    toItemId: string
    toItemName: string
    toItemEmoji: string
    type: RelationType
    description: string
  } | null>(null)

  const movingRecords = useAppStore((state) => state.movingRecords)
  const addMovingRecord = useAppStore((state) => state.addMovingRecord)

  const fileInputRef = useRef<HTMLInputElement>(null)
  const exportData = useAppStore((state) => state.exportAllData)
  const importData = useAppStore((state) => state.importAllData)
  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  useEffect(() => {
    if (toast) {
      const timer = setTimeout(() => setToast(null), 2500)
      return () => clearTimeout(timer)
    }
  }, [toast])

  const availableItems = useMemo(() => {
    const usedIds = new Set(
      grid.flat().filter((i): i is PackedItem => i !== null).map((i) => i.templateId),
    )
    return packingItemTemplates.filter((t) => !usedIds.has(t.id))
  }, [grid])

  const packedItems = useMemo(
    () => grid.flat().filter((i): i is PackedItem => i !== null),
    [grid],
  )

  const canPlace = useCallback(
    (template: PackingItemTemplate, startX: number, startY: number): boolean => {
      const { w, h } = sizeMap[template.size]
      if (startX + w > GRID_SIZE || startY + h > GRID_SIZE) return false
      for (let y = startY; y < startY + h; y++) {
        for (let x = startX; x < startX + w; x++) {
          if (grid[y][x] !== null) return false
        }
      }
      return true
    },
    [grid],
  )

  const triggerRelationSuggestion = useCallback(
    (justPacked: PackedItem) => {
      if (!lastPackedItem) {
        setLastPackedItem(justPacked)
        return
      }
      const suggested = recommendRelatedItem(justPacked, availableItems, packedItems)
      if (suggested) {
        const typeSuggestions = getRelationTypeSuggestions(lastPackedItem, suggested)
        const suggestedType = typeSuggestions[0] || '其他'
        const prompt = getRelationPrompt(suggestedType)
        setRelationSuggestion({
          fromItem: lastPackedItem,
          suggestedItem: suggested,
          suggestedType,
          prompt,
        })
      }
      setLastPackedItem(justPacked)
    },
    [lastPackedItem, availableItems, packedItems],
  )

  const handleCellClick = useCallback(
    (x: number, y: number) => {
      if (!selectedItem) {
        const item = grid[y][x]
        if (item) {
          setCurrentMemory({
            itemId: item.id,
            itemName: item.name,
            story: item.memoryStory,
            emoji: item.emoji,
            isEditing: false,
          })
          setEditingStory(item.memoryStory)
        }
        return
      }

      if (!canPlace(selectedItem, x, y)) return

      const { w, h } = sizeMap[selectedItem.size]
      const memory = selectedItem.memoryPrompts[
        Math.floor(Math.random() * selectedItem.memoryPrompts.length)
      ]

      const newItem: PackedItem = {
        id: `packed-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        templateId: selectedItem.id,
        name: selectedItem.name,
        category: selectedItem.category,
        size: selectedItem.size,
        memoryStory: memory,
        emoji: selectedItem.emoji,
        gridX: x,
        gridY: y,
      }

      const newGrid = grid.map((row) => [...row])
      for (let yy = y; yy < y + h; yy++) {
        for (let xx = x; xx < x + w; xx++) {
          newGrid[yy][xx] = newItem
        }
      }

      setGrid(newGrid)
      setSelectedItem(null)
      setCurrentMemory({
        itemId: newItem.id,
        itemName: selectedItem.name,
        story: memory,
        emoji: selectedItem.emoji,
        isEditing: false,
      })
      setEditingStory(memory)
      triggerRelationSuggestion(newItem)
    },
    [selectedItem, grid, canPlace, triggerRelationSuggestion],
  )

  const handleSaveStory = () => {
    if (!currentMemory) return
    const newStory = editingStory.trim()
    if (!newStory) return

    setGrid((prevGrid) => {
      const newGrid = prevGrid.map((row) => row.slice())
      for (let y = 0; y < GRID_SIZE; y++) {
        for (let x = 0; x < GRID_SIZE; x++) {
          const cell = newGrid[y][x]
          if (cell && cell.id === currentMemory.itemId) {
            const updated = { ...cell, memoryStory: newStory }
            newGrid[y][x] = updated
            if (lastPackedItem?.id === cell.id) {
              setLastPackedItem(updated)
            }
            if (relationSuggestion?.fromItem.id === cell.id) {
              setRelationSuggestion((prev) => (prev ? { ...prev, fromItem: updated } : prev))
            }
          }
        }
      }
      return newGrid
    })

    setCurrentMemory((prev) => (prev ? { ...prev, story: newStory, isEditing: false } : prev))
    setToast({ type: 'success', text: '记忆故事已保存' })
  }

  const handleReset = () => {
    setGrid(Array(GRID_SIZE).fill(null).map(() => Array(GRID_SIZE).fill(null)))
    setSelectedItem(null)
    setCurrentMemory(null)
    setShowSuccess(false)
    setRelations([])
    setLastPackedItem(null)
    setRelationSuggestion(null)
    setRelationEditor(null)
  }

  const handleFinish = () => {
    if (packedItems.length < 3) return
    const finalItems = grid
      .flat()
      .filter((i): i is PackedItem => i !== null)
      .filter((item, idx, arr) => arr.findIndex((it) => it.id === item.id) === idx)

    const record = {
      id: `move-${Date.now()}`,
      fromAddress: '上一个城中村',
      toAddress: '下一个城中村',
      moveDate: new Date().toISOString().split('T')[0],
      description: `这次打包了 ${finalItems.length} 件充满回忆的物品`,
      items: finalItems,
      relations: relations.length > 0 ? relations : [],
    }
    addMovingRecord(record)
    setShowSuccess(true)
    setTimeout(() => {
      setShowSuccess(false)
      handleReset()
    }, 3000)
  }

  const handleAcceptSuggestion = () => {
    if (!relationSuggestion) return
    const { fromItem, suggestedItem, suggestedType, prompt } = relationSuggestion
    setSelectedItem(suggestedItem)
    setRelationEditor({
      fromItem,
      toItemId: `pending-${Date.now()}`,
      toItemName: suggestedItem.name,
      toItemEmoji: suggestedItem.emoji,
      type: suggestedType,
      description: prompt,
    })
    setRelationSuggestion(null)
  }

  const handleSkipSuggestion = () => {
    setRelationSuggestion(null)
  }

  const openRelationEditorForItem = (fromItem: PackedItem) => {
    const otherItems = packedItems.filter((i) => i.id !== fromItem.id)
    if (otherItems.length === 0) {
      setToast({ type: 'error', text: '先多打包几件物品，再建立关系吧' })
      return
    }
    const toItem = otherItems[Math.floor(Math.random() * otherItems.length)]
    const typeSuggestions = getRelationTypeSuggestions(fromItem, toItem)
    const suggestedType = typeSuggestions[0] || '其他'
    setRelationEditor({
      fromItem,
      toItemId: toItem.id,
      toItemName: toItem.name,
      toItemEmoji: toItem.emoji,
      type: suggestedType,
      description: getRelationPrompt(suggestedType),
    })
  }

  const confirmRelation = () => {
    if (!relationEditor) return
    const { fromItem, toItemId, type, description } = relationEditor
    const toItem = packedItems.find((i) => i.id === toItemId)
    if (!toItem) {
      setToast({ type: 'error', text: '目标物品还没有打包入箱' })
      return
    }
    const alreadyExists = relations.some(
      (r) =>
        (r.fromItemId === fromItem.id && r.toItemId === toItem.id) ||
        (r.fromItemId === toItem.id && r.toItemId === fromItem.id),
    )
    if (alreadyExists) {
      setToast({ type: 'error', text: '这两件物品已经建立过关系了' })
      setRelationEditor(null)
      return
    }
    const relation: ItemRelation = {
      id: `rel-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      fromItemId: fromItem.id,
      toItemId: toItem.id,
      type,
      description: description.trim() || getRelationPrompt(type),
      createdAt: Date.now(),
    }
    setRelations((prev) => [...prev, relation])
    setRelationEditor(null)
    setToast({ type: 'success', text: `已建立「${type}」关系！` })
  }

  const handleExport = () => {
    const json = exportData()
    const blob = new Blob([json], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `城中村记忆_${new Date().toISOString().split('T')[0]}.json`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
    setToast({ type: 'success', text: '已导出所有数据（含关系链）' })
  }

  const handleImportClick = () => {
    fileInputRef.current?.click()
  }

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = (ev) => {
      const json = ev.target?.result as string
      const result = importData(json)
      setToast({ type: result.success ? 'success' : 'error', text: result.message })
    }
    reader.readAsText(file)
    e.target.value = ''
  }

  const usedCapacity = packedItems.reduce((sum, item) => {
    const { w, h } = sizeMap[item.size]
    return sum + w * h
  }, 0)
  const totalCapacity = GRID_SIZE * GRID_SIZE
  const capacityPercent = Math.round((usedCapacity / totalCapacity) * 100)

  return (
    <PageWrapper>
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className={`fixed top-20 left-1/2 -translate-x-1/2 z-50 px-5 py-3 border-3 border-ink-black font-bold ${
              toast.type === 'success' ? 'bg-alley-green text-white' : 'bg-neon-pink text-white'
            }`}
            style={{ boxShadow: '3px 3px 0 #1A1A1A' }}
          >
            {toast.text}
          </motion.div>
        )}
      </AnimatePresence>

      <motion.div
        className="text-center mb-8"
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
      >
        <h1 className="handwritten text-4xl md:text-6xl text-ink-black mb-3">
          📦 搬家打包游戏
        </h1>
        <p className="text-ink-black/60 max-w-lg mx-auto">
          在有限的纸箱空间里，选择你最想带走的记忆
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 mt-4">
          {movingRecords.length > 0 && (
            <Link
              to="/packing/timeline"
              className="inline-flex items-center gap-2 px-4 py-2 bg-white border-3 border-ink-black font-bold text-ink-black"
              style={{ boxShadow: '3px 3px 0 #1A1A1A' }}
            >
              <Clock size={18} />
              我的搬家时间线 ({movingRecords.length})
            </Link>
          )}
          <button
            className="inline-flex items-center gap-2 px-4 py-2 bg-white border-3 border-ink-black font-bold text-ink-black"
            style={{ boxShadow: '3px 3px 0 #1A1A1A' }}
            onClick={handleExport}
          >
            📤 导出数据
          </button>
          <button
            className="inline-flex items-center gap-2 px-4 py-2 bg-white border-3 border-ink-black font-bold text-ink-black"
            style={{ boxShadow: '3px 3px 0 #1A1A1A' }}
            onClick={handleImportClick}
          >
            📥 导入数据
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json"
            className="hidden"
            onChange={handleImportFile}
          />
        </div>
      </motion.div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-8">
        <div className="lg:col-span-3">
          <div className="relative">
            <div
              className="relative bg-earth-brown/20 sticker-border p-4"
              style={{
                backgroundImage: `
                  repeating-linear-gradient(45deg, transparent, transparent 10px, rgba(139,90,43,0.1) 10px, rgba(139,90,43,0.1) 20px)
                `,
              }}
            >
              <Tape color="yellow" rotate={-5} width={90} className="top-0 left-8" />
              <Tape color="orange" rotate={4} width={80} className="top-0 right-8" />

              <div className="pt-4 mb-4 flex flex-wrap items-center justify-between gap-3">
                <h3 className="handwritten text-2xl text-ink-black">搬家纸箱</h3>
                <div className="flex items-center gap-3">
                  {relations.length > 0 && (
                    <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-electric-teal/20 border-2 border-electric-teal text-sm font-bold text-electric-teal">
                      <Link2 size={14} />
                      {relations.length} 条关系链
                    </div>
                  )}
                  <div className="flex items-center gap-2">
                    <div className="w-32 h-4 bg-white border-2 border-ink-black overflow-hidden">
                      <motion.div
                        className="h-full bg-neon-orange"
                        initial={{ width: 0 }}
                        animate={{ width: `${capacityPercent}%` }}
                        transition={{ duration: 0.3 }}
                      />
                    </div>
                    <span className="text-sm font-bold text-ink-black">
                      {usedCapacity}/{totalCapacity}
                    </span>
                  </div>
                </div>
              </div>

              <div className="relative aspect-square max-w-md mx-auto bg-wall-cream border-3 border-ink-black p-2">
                <div className="grid grid-cols-6 gap-0.5 w-full h-full">
                  {grid.map((row, y) =>
                    row.map((cell, x) => {
                      const isTopLeft = cell && cell.gridX === x && cell.gridY === y
                      const { w, h } = cell
                        ? sizeMap[cell.size]
                        : { w: 1, h: 1 }
                      const canPlaceHere =
                        selectedItem && canPlace(selectedItem, x, y)

                      return (
                        <motion.div
                          key={`${x}-${y}`}
                          className={`relative border border-earth-brown/30 transition-colors cursor-pointer ${
                            canPlaceHere
                              ? 'bg-neon-orange/30 hover:bg-neon-orange/50'
                              : selectedItem
                                ? 'bg-white/50 hover:bg-neon-pink/20'
                                : 'bg-white/30 hover:bg-white/60'
                          }`}
                          onClick={() => handleCellClick(x, y)}
                          whileTap={{ scale: 0.95 }}
                        >
                          {isTopLeft && (
                            <motion.div
                              className={`absolute inset-0 ${
                                cell!.size === 'large'
                                  ? 'bg-electric-teal'
                                  : cell!.size === 'medium'
                                    ? 'bg-neon-pink'
                                    : 'bg-neon-orange'
                              } border-2 border-ink-black flex items-center justify-center overflow-hidden z-10`}
                              style={{
                                width: `${w * 100}%`,
                                height: `${h * 100}%`,
                                boxShadow: '2px 2px 0 rgba(0,0,0,0.2)',
                              }}
                              initial={{ scale: 0 }}
                              animate={{ scale: 1 }}
                              transition={{ type: 'spring', stiffness: 300 }}
                            >
                              <span className="text-2xl md:text-3xl">{cell!.emoji}</span>
                            </motion.div>
                          )}
                        </motion.div>
                      )
                    }),
                  )}
                </div>
              </div>

              <div className="mt-4 flex flex-wrap justify-center gap-3">
                <motion.button
                  className="inline-flex items-center gap-2 px-4 py-2 bg-white border-3 border-ink-black font-bold text-ink-black"
                  style={{ boxShadow: '3px 3px 0 #1A1A1A' }}
                  onClick={handleReset}
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                >
                  <RotateCcw size={18} />
                  重新打包
                </motion.button>
                <AnimatePresence>
                  {packedItems.length >= 3 && !showSuccess && (
                    <motion.button
                      className="sticker-btn bg-alley-green text-white inline-flex items-center gap-2"
                      onClick={handleFinish}
                      initial={{ scale: 0 }}
                      animate={{ scale: 1 }}
                      exit={{ scale: 0 }}
                      whileHover={{ scale: 1.05 }}
                    >
                      <CheckCircle2 size={18} />
                      完成这次搬家
                    </motion.button>
                  )}
                  {showSuccess && (
                    <motion.div
                      className="inline-flex items-center gap-2 px-5 py-3 bg-alley-green text-white font-bold border-3 border-ink-black"
                      style={{ boxShadow: '4px 4px 0 #1A1A1A' }}
                      initial={{ scale: 0 }}
                      animate={{ scale: 1 }}
                    >
                      ✅ 已记录到搬家时间线！
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-2 space-y-6">
          <AnimatePresence>
            {relationSuggestion && (
              <motion.div
                initial={{ opacity: 0, y: 20, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -20 }}
                className="relative bg-wall-cream sticker-border p-5 overflow-hidden"
              >
                <Tape color="teal" rotate={-3} width={50} className="top-0 left-4" />
                <div className="absolute top-2 right-2 text-3xl opacity-20">
                  <Sparkles />
                </div>
                <div className="pt-2">
                  <div className="flex items-center gap-2 mb-3">
                    <Lightbulb size={18} className="text-neon-orange" />
                    <h4 className="handwritten text-lg text-ink-black font-bold">
                      记忆串联提示
                    </h4>
                  </div>
                  <div className="flex items-center gap-2 mb-3 text-sm">
                    <span className="text-2xl">{relationSuggestion.fromItem.emoji}</span>
                    <ChevronRight size={16} className="text-ink-black/40" />
                    <span className="text-2xl">{relationSuggestion.suggestedItem.emoji}</span>
                    <span className="text-ink-black/60 ml-1">
                      {relationSuggestion.fromItem.name} → {relationSuggestion.suggestedItem.name}
                    </span>
                  </div>
                  <p className="text-sm text-ink-black/80 mb-4 leading-relaxed bg-white/60 p-3 border-2 border-dashed border-ink-black/20">
                    <span className="font-bold text-neon-pink">💭 问：</span>
                    {relationSuggestion.prompt}
                  </p>
                  <div className="flex gap-2">
                    <motion.button
                      className="flex-1 inline-flex items-center justify-center gap-2 px-3 py-2 bg-neon-orange text-white font-bold border-3 border-ink-black"
                      style={{ boxShadow: '2px 2px 0 #1A1A1A' }}
                      whileHover={{ scale: 1.03 }}
                      whileTap={{ scale: 0.97 }}
                      onClick={handleAcceptSuggestion}
                    >
                      <Link2 size={16} />
                      打包并建立关系
                    </motion.button>
                    <motion.button
                      className="px-3 py-2 bg-white text-ink-black/50 border-3 border-ink-black/20 text-sm"
                      whileHover={{ scale: 1.03 }}
                      onClick={handleSkipSuggestion}
                    >
                      跳过
                    </motion.button>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <AnimatePresence>
            {relationEditor && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                className="relative bg-wall-cream sticker-border p-5"
              >
                <Tape color="pink" rotate={4} width={50} className="top-0 right-4" />
                <button
                  className="absolute top-2 left-2 p-1"
                  onClick={() => setRelationEditor(null)}
                >
                  <X size={16} className="text-ink-black/50" />
                </button>
                <div className="pt-2">
                  <h4 className="handwritten text-lg text-ink-black mb-3 text-center font-bold">
                    🔗 建立物品关系
                  </h4>
                  <div className="flex items-center justify-center gap-3 mb-4">
                    <div className="text-center">
                      <div className="text-3xl mb-1">{relationEditor.fromItem.emoji}</div>
                      <div className="text-xs font-bold text-ink-black truncate max-w-[80px]">
                        {relationEditor.fromItem.name}
                      </div>
                    </div>
                    <Link2 size={20} className="text-neon-pink" />
                    <div className="text-center">
                      <div className="text-3xl mb-1">{relationEditor.toItemEmoji}</div>
                      <div className="text-xs font-bold text-ink-black truncate max-w-[80px]">
                        {relationEditor.toItemName}
                      </div>
                    </div>
                  </div>
                  <label className="block text-xs font-bold text-ink-black/60 mb-1.5">
                    关系类型
                  </label>
                  <div className="grid grid-cols-2 gap-1.5 mb-3">
                    {RELATION_TYPES.map((type) => (
                      <button
                        key={type}
                        className={`text-xs py-1.5 px-2 border-2 border-ink-black/50 font-bold transition-colors ${
                          relationEditor.type === type
                            ? 'bg-neon-orange text-white border-neon-orange'
                            : 'bg-white text-ink-black/70 hover:bg-wall-cream'
                        }`}
                        onClick={() =>
                          setRelationEditor((prev) =>
                            prev ? { ...prev, type, description: getRelationPrompt(type) } : prev,
                          )
                        }
                      >
                        {type}
                      </button>
                    ))}
                  </div>
                  <label className="block text-xs font-bold text-ink-black/60 mb-1.5">
                    它们的故事 / 关联描述
                  </label>
                  <textarea
                    value={relationEditor.description}
                    onChange={(e) =>
                      setRelationEditor((prev) =>
                        prev ? { ...prev, description: e.target.value } : prev,
                      )
                    }
                    className="w-full h-20 p-3 bg-white/70 border-2 border-dashed border-ink-black/30 text-sm text-ink-black resize-none focus:outline-none focus:border-neon-orange"
                    placeholder="描述一下这两件物品之间的故事..."
                  />
                  <motion.button
                    className="w-full mt-4 inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-alley-green text-white font-bold border-3 border-ink-black"
                    style={{ boxShadow: '3px 3px 0 #1A1A1A' }}
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={confirmRelation}
                  >
                    <Link2 size={16} />
                    确认建立关系
                  </motion.button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <div className="relative bg-white sticker-border p-5">
            <Tape color="pink" rotate={-3} width={60} className="top-0 left-4" />
            <h3 className="handwritten text-2xl text-ink-black mb-4 pt-2">
              待打包物品 ({availableItems.length})
            </h3>
            <p className="text-xs text-ink-black/50 mb-3">
              {selectedItem
                ? `已选「${selectedItem.name}」，点击纸箱空位放置`
                : '点击物品选择，再点击纸箱放置'}
            </p>
            <div className="grid grid-cols-2 gap-2 max-h-64 overflow-y-auto pr-1">
              {availableItems.map((item) => (
                <motion.button
                  key={item.id}
                  className={`relative p-3 border-3 border-ink-black text-left transition-all ${
                    selectedItem?.id === item.id
                      ? 'bg-neon-orange text-white'
                      : 'bg-wall-cream hover:bg-wall-cream/80'
                  }`}
                  style={{ boxShadow: '2px 2px 0 #1A1A1A' }}
                  onClick={() =>
                    setSelectedItem(selectedItem?.id === item.id ? null : item)
                  }
                  whileHover={{ y: -2 }}
                  whileTap={{ scale: 0.95 }}
                >
                  <div className="text-2xl mb-1">{item.emoji}</div>
                  <div className="text-xs font-bold truncate">{item.name}</div>
                  <div className="text-[10px] opacity-70">
                    {sizeLabel[item.size]} · {item.category}
                  </div>
                </motion.button>
              ))}
            </div>
          </div>

          <AnimatePresence mode="wait">
            {currentMemory && (
              <motion.div
                key="memory"
                className="relative bg-wall-cream sticker-border p-5"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                transition={{ type: 'spring' }}
              >
                <Tape color="teal" rotate={3} width={55} className="top-0 right-4" />
                <button
                  className="absolute top-2 left-2 p-1"
                  onClick={() => setCurrentMemory(null)}
                >
                  <X size={16} className="text-ink-black/50" />
                </button>
                <div className="pt-4">
                  <div className="flex items-center gap-3 mb-3">
                    <div className="text-4xl">{currentMemory.emoji}</div>
                    <div className="flex-1">
                      <h4 className="handwritten text-xl text-ink-black">
                        {currentMemory.itemName}
                      </h4>
                    </div>
                    {!currentMemory.isEditing ? (
                      <button
                        className="p-2 bg-white border-2 border-ink-black text-ink-black"
                        style={{ boxShadow: '2px 2px 0 #1A1A1A' }}
                        onClick={() =>
                          setCurrentMemory((p) => (p ? { ...p, isEditing: true } : p))
                        }
                        title="编辑记忆"
                      >
                        <Pencil size={14} />
                      </button>
                    ) : (
                      <button
                        className="p-2 bg-alley-green text-white border-2 border-ink-black"
                        style={{ boxShadow: '2px 2px 0 #1A1A1A' }}
                        onClick={handleSaveStory}
                        title="保存记忆"
                      >
                        <Save size={14} />
                      </button>
                    )}
                  </div>
                  <div className="relative bg-white/70 border-2 border-dashed border-ink-black/30 p-4">
                    <div className="absolute -top-2 left-4 bg-wall-cream px-2 text-xs text-ink-black/50">
                      📝 记忆故事
                    </div>
                    {currentMemory.isEditing ? (
                      <textarea
                        value={editingStory}
                        onChange={(e) => setEditingStory(e.target.value)}
                        className="w-full min-h-[120px] bg-transparent text-sm text-ink-black/80 leading-relaxed resize-none focus:outline-none"
                        placeholder="写下你的记忆..."
                      />
                    ) : (
                      <p className="text-sm text-ink-black/80 leading-relaxed italic">
                        "{currentMemory.story}"
                      </p>
                    )}
                  </div>
                  {packedItems.length >= 2 && !relationEditor && (
                    <motion.button
                      className="w-full mt-4 inline-flex items-center justify-center gap-2 px-4 py-2 bg-neon-pink/15 text-neon-pink font-bold border-2 border-dashed border-neon-pink/50"
                      whileHover={{ scale: 1.01 }}
                      onClick={() => {
                        const currentItem = packedItems.find(
                          (i) => i.id === currentMemory.itemId,
                        )
                        if (currentItem) openRelationEditorForItem(currentItem)
                      }}
                    >
                      <Link2 size={16} />
                      和其他物品建立关系
                    </motion.button>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <div className="relative bg-neon-orange/10 sticker-border p-4">
            <Package size={18} className="inline-block text-neon-orange mr-2" />
            <span className="text-sm text-ink-black/70">
              已装入 <b className="text-ink-black">{packedItems.length}</b> 件物品
              {packedItems.length < 3 && (
                <span className="text-neon-orange ml-2">
                  （至少装3件才能完成搬家）
                </span>
              )}
            </span>
          </div>
        </div>
      </div>
    </PageWrapper>
  )
}
