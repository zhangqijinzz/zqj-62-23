import { useState, useMemo, useRef, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Link } from 'react-router-dom'
import {
  ArrowLeft,
  Package,
  Calendar,
  MapPin,
  Link2,
  Plus,
  X,
  Download,
  Upload,
  Sparkles,
} from 'lucide-react'
import PageWrapper from '@/components/PageWrapper'
import Tape from '@/components/Tape'
import { useAppStore } from '@/store/useAppStore'
import { getRelationPrompt, getRelationTypeSuggestions } from '@/utils/itemRelations'
import type { MovingRecord, ItemRelation, PackedItem, RelationType } from '@/types'

const RELATION_TYPES: RelationType[] = [
  '同属一个人',
  '来自同一个家',
  '同一段回忆',
  '经常一起用',
  '先后使用',
  '其他',
]

const relationColors: Record<RelationType, string> = {
  '同属一个人': '#FF6B35',
  '来自同一个家': '#F72585',
  '同一段回忆': '#7209B7',
  '经常一起用': '#4CC9F0',
  '先后使用': '#2EC4B6',
  '其他': '#6B705C',
}

function buildRelationGraph(record: MovingRecord) {
  const relations = record.relations || []
  const items = record.items
  const itemMap = new Map(items.map((it) => [it.id, it]))
  return { relations, items, itemMap }
}

export default function TimelinePage() {
  const movingRecords = useAppStore((state) => state.movingRecords)
  const addRelationToRecord = useAppStore((s) => s.addRelationToRecord)
  const updateMovingRecord = useAppStore((s) => s.updateMovingRecord)
  const exportData = useAppStore((s) => s.exportAllData)
  const importData = useAppStore((s) => s.importAllData)

  const [expandedRecordId, setExpandedRecordId] = useState<string | null>(null)
  const [relationEditor, setRelationEditor] = useState<{
    recordId: string
    fromItemId: string | null
    toItemId: string | null
    type: RelationType
    description: string
    mode: 'create' | 'edit'
  } | null>(null)
  const [selectedFromItem, setSelectedFromItem] = useState<PackedItem | null>(null)

  const fileInputRef = useRef<HTMLInputElement>(null)
  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  useEffect(() => {
    if (toast) {
      const t = setTimeout(() => setToast(null), 2500)
      return () => clearTimeout(t)
    }
  }, [toast])

  const handleExport = () => {
    const json = exportData()
    const blob = new Blob([json], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = '城中村记忆_' + new Date().toISOString().split('T')[0] + '.json'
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

  const openCreateRelation = (record: MovingRecord, fromItem?: PackedItem) => {
    const firstItem = fromItem || record.items[0]
    setRelationEditor({
      recordId: record.id,
      fromItemId: firstItem?.id || null,
      toItemId: null,
      type: '其他',
      description: getRelationPrompt('其他'),
      mode: 'create',
    })
    setSelectedFromItem(firstItem || null)
  }

  const pickRandomRelation = (record: MovingRecord) => {
    if (record.items.length >= 2) {
      const fromItem = record.items[Math.floor(Math.random() * record.items.length)]
      let toItem = record.items[Math.floor(Math.random() * record.items.length)]
      while (toItem.id === fromItem.id) {
        toItem = record.items[Math.floor(Math.random() * record.items.length)]
      }
      const typeSuggestions = getRelationTypeSuggestions(fromItem, toItem)
      const suggestedType = typeSuggestions[0] || '其他'
      setRelationEditor({
        recordId: record.id,
        fromItemId: fromItem.id,
        toItemId: toItem.id,
        type: suggestedType,
        description: getRelationPrompt(suggestedType),
        mode: 'create',
      })
      setSelectedFromItem(fromItem)
      setExpandedRecordId(record.id)
    }
  }

  const confirmAddRelation = () => {
    if (!relationEditor) return
    const { recordId, fromItemId, toItemId, type, description } = relationEditor
    if (!fromItemId || !toItemId) {
      setToast({ type: 'error', text: '请选择两件物品' })
      return
    }
    if (fromItemId === toItemId) {
      setToast({ type: 'error', text: '不能选择同一件物品' })
      return
    }
    const record = movingRecords.find((r) => r.id === recordId)
    if (!record) return
    const existing = record.relations || []
    const alreadyExists = existing.some(
      (r) =>
        (r.fromItemId === fromItemId && r.toItemId === toItemId) ||
        (r.fromItemId === toItemId && r.toItemId === fromItemId),
    )
    if (alreadyExists) {
      setToast({ type: 'error', text: '这两件物品已经有过关系了' })
      return
    }
    const relation: ItemRelation = {
      id: 'rel-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
      fromItemId,
      toItemId,
      type,
      description: description.trim() || getRelationPrompt(type),
      createdAt: Date.now(),
    }
    addRelationToRecord(recordId, relation)
    setRelationEditor(null)
    setToast({ type: 'success', text: '已建立「' + type + '」关系！' })
  }

  const toastClass =
    toast?.type === 'success' ? 'bg-alley-green text-white' : 'bg-neon-pink text-white'

  return (
    <PageWrapper>
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className={
              'fixed top-20 left-1/2 -translate-x-1/2 z-50 px-5 py-3 border-3 border-ink-black font-bold ' +
              toastClass
            }
            style={{ boxShadow: '3px 3px 0 #1A1A1A' }}
          >
            {toast.text}
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {relationEditor && (
          <RelationEditorModal
            editor={relationEditor}
            records={movingRecords}
            onClose={() => {
              setRelationEditor(null)
              setSelectedFromItem(null)
            }}
            onConfirm={confirmAddRelation}
            onChange={setRelationEditor}
          />
        )}
      </AnimatePresence>

      <div className="flex items-center justify-between mb-8 flex-wrap gap-3">
        <Link
          to="/packing"
          className="inline-flex items-center gap-2 px-4 py-2 bg-white border-3 border-ink-black font-bold text-ink-black"
          style={{ boxShadow: '3px 3px 0 #1A1A1A' }}
        >
          <ArrowLeft size={18} />
          返回打包游戏
        </Link>
        <h1 className="handwritten text-3xl md:text-4xl text-ink-black">
          🕰️ 我的搬家时间线
        </h1>
        <div className="flex gap-2">
          <button
            className="inline-flex items-center gap-2 px-3 py-2 bg-white border-3 border-ink-black font-bold text-ink-black text-sm"
            style={{ boxShadow: '2px 2px 0 #1A1A1A' }}
            onClick={handleExport}
          >
            <Download size={16} />
            导出
          </button>
          <button
            className="inline-flex items-center gap-2 px-3 py-2 bg-white border-3 border-ink-black font-bold text-ink-black text-sm"
            style={{ boxShadow: '2px 2px 0 #1A1A1A' }}
            onClick={handleImportClick}
          >
            <Upload size={16} />
            导入
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json"
            className="hidden"
            onChange={handleImportFile}
          />
        </div>
      </div>

      {movingRecords.length === 0 ? (
        <motion.div
          className="text-center py-20 bg-white sticker-border"
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
        >
          <div className="text-6xl mb-4">🏚️</div>
          <h3 className="handwritten text-2xl text-ink-black mb-2">还没有搬家记录</h3>
          <p className="text-ink-black/60 mb-6">去打包游戏，记录你的第一次搬家吧！</p>
          <Link
            to="/packing"
            className="sticker-btn bg-neon-orange text-white inline-flex items-center"
          >
            📦 去打包
          </Link>
        </motion.div>
      ) : (
        <div className="relative">
          <div className="absolute left-1/2 top-0 bottom-0 w-1 bg-earth-brown/30 -translate-x-1/2 hidden md:block" />

          <div className="space-y-10">
            {movingRecords.map((record, index) => {
              const isLeft = index % 2 === 0
              const isExpanded = expandedRecordId === record.id
              const hasRelations = (record.relations?.length || 0) > 0
              return (
                <motion.div
                  key={record.id}
                  className={
                    'relative md:grid md:grid-cols-2 md:gap-8 ' +
                    (isLeft ? '' : 'md:[&>div:first-child]:col-start-2')
                  }
                  initial={{ opacity: 0, y: 30 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.1 }}
                >
                  <div className="hidden md:flex absolute left-1/2 top-6 w-4 h-4 -translate-x-1/2 bg-neon-orange border-3 border-ink-black rounded-full z-10" />

                  <div className={isLeft ? 'md:pr-8' : 'md:pl-8 md:col-start-2'}>
                    <div className="relative bg-white sticker-border p-5">
                      <Tape
                        color={isLeft ? 'yellow' : 'pink'}
                        rotate={isLeft ? -4 : 4}
                        width={65}
                        className={'top-0 ' + (isLeft ? 'left-6' : 'right-6')}
                      />

                      <div className="pt-2">
                        <div className="flex items-center gap-2 text-ink-black/50 text-sm mb-3 flex-wrap">
                          <Calendar size={14} />
                          {record.moveDate}
                          <span className="ml-auto text-neon-orange font-bold">
                            第 {movingRecords.length - index} 次搬家
                          </span>
                        </div>

                        <div className="flex items-center gap-2 mb-3 text-sm flex-wrap">
                          <MapPin size={14} className="text-neon-pink" />
                          <span className="text-ink-black/70">{record.fromAddress}</span>
                          <span className="text-ink-black/40">→</span>
                          <span className="text-ink-black/70">{record.toAddress}</span>
                        </div>

                        <p className="text-ink-black/60 text-sm mb-4">{record.description}</p>

                        <div className="border-t-2 border-dashed border-ink-black/20 pt-3">
                          <div className="flex items-center gap-2 text-sm font-bold text-ink-black/70 mb-3 flex-wrap">
                            <Package size={14} />
                            带走了 {record.items.length} 件记忆
                            {hasRelations && record.relations && (
                              <span className="ml-auto inline-flex items-center gap-1 text-electric-teal">
                                <Link2 size={14} />
                                {record.relations.length} 条关系链
                              </span>
                            )}
                          </div>
                          <div className="flex flex-wrap gap-2">
                            {record.items.map((item) => (
                              <motion.div
                                key={item.id}
                                className="flex items-center gap-1.5 px-2 py-1 bg-wall-cream border-2 border-ink-black/50 text-xs cursor-pointer"
                                whileHover={{ y: -2 }}
                                title={item.memoryStory}
                                onClick={() =>
                                  setExpandedRecordId(isExpanded ? null : record.id)
                                }
                              >
                                <span>{item.emoji}</span>
                                <span className="truncate max-w-[80px]">{item.name}</span>
                              </motion.div>
                            ))}
                          </div>
                        </div>

                        <AnimatePresence>
                          {isExpanded && (
                            <RelationGraphView
                              record={record}
                              onAddRelation={() => openCreateRelation(record)}
                              onQuickRelation={pickRandomRelation}
                              hasRelations={hasRelations}
                            />
                          )}
                        </AnimatePresence>

                        <div className="mt-4 flex gap-2 flex-wrap">
                          <motion.button
                            className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-bold border-2 border-ink-black/50 bg-wall-cream hover:bg-neon-pink/10 text-ink-black"
                            whileHover={{ y: -1 }}
                            onClick={() =>
                              setExpandedRecordId(isExpanded ? null : record.id)
                            }
                          >
                            <Sparkles size={14} />
                            {isExpanded ? '收起关系链' : '展开关系链'}
                          </motion.button>
                          <motion.button
                            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-bold border-2 border-ink-black/50 bg-alley-green text-white"
                            whileHover={{ y: -1 }}
                            onClick={() => {
                              if (record.items.length >= 2) pickRandomRelation(record)
                              else setToast({ type: 'error', text: '至少需要2件物品' })
                            }}
                          >
                            <Plus size={14} />
                            补充关系
                          </motion.button>
                        </div>
                      </div>
                    </div>
                  </div>
                </motion.div>
              )
            })}
          </div>
        </div>
      )}
    </PageWrapper>
  )
}

function RelationGraphView({
  record,
  onAddRelation,
  onQuickRelation,
  hasRelations,
}: {
  record: MovingRecord
  onAddRelation: () => void
  onQuickRelation: (rec: MovingRecord) => void
  hasRelations: boolean
}) {
  const { items, relations } = buildRelationGraph(record)

  const positions = useMemo(() => {
    const cols = Math.min(items.length, 4)
    return items.map((_, i) => {
      const col = i % cols
      const row = Math.floor(i / cols)
      return {
        x: 50 + col * 140 + (row % 2 === 1 ? 40 : 0),
        y: 50 + row * 110,
      }
    })
  }, [items.length])

  const svgWidth = Math.max(560, 100 + Math.min(items.length, 4) * 140 + 80)
  const svgHeight = 80 + Math.ceil(items.length / 4) * 110 + 40

  return (
    <motion.div
      initial={{ height: 0, opacity: 0 }}
      animate={{ height: 'auto', opacity: 1 }}
      exit={{ height: 0, opacity: 0 }}
      className="overflow-hidden"
    >
      <div className="mt-4 pt-4 border-t-2 border-dashed border-ink-black/20">
        <div className="flex items-center justify-between mb-3">
          <h4 className="handwritten text-lg text-ink-black">🔗 物品关系链</h4>
          <button className="text-xs text-neon-pink font-bold" onClick={() => onQuickRelation(record)}>
            智能关联一下
          </button>
        </div>

        {!hasRelations && (
          <div className="mb-3 text-xs text-ink-black/50 bg-wall-cream/60 p-2 border border-dashed border-ink-black/20">
            这次搬家还没有物品之间的关系。点击"补充关系"，把散落的记忆串起来吧~
          </div>
        )}

        <div className="relative bg-wall-cream/40 border-2 border-ink-black/10 p-2 overflow-x-auto">
          <svg width={svgWidth} height={svgHeight} className="min-w-full">
            {relations.map((rel) => {
              const fromIdx = items.findIndex((i) => i.id === rel.fromItemId)
              const toIdx = items.findIndex((i) => i.id === rel.toItemId)
              if (fromIdx === -1 || toIdx === -1) return null
              const from = positions[fromIdx]
              const to = positions[toIdx]
              const color = relationColors[rel.type] || '#666'
              const midX = (from.x + to.x) / 2
              const midY = (from.y + to.y) / 2
              const dx = to.x - from.x
              const dy = to.y - from.y
              const cx = midX - dy * 0.1
              const cy = midY + dx * 0.1
              const pathD = 'M ' + from.x + ' ' + from.y + ' Q ' + cx + ' ' + cy + ' ' + to.x + ' ' + to.y
              return (
                <g key={rel.id}>
                  <path
                    d={pathD}
                    stroke={color}
                    strokeWidth={2.5}
                    fill="none"
                    strokeDasharray="6 4"
                    strokeLinecap="round"
                    opacity={0.85}
                  />
                  <text
                    x={cx}
                    y={cy - 4}
                    fontSize="10"
                    fill={color}
                    textAnchor="middle"
                    className="font-bold"
                  >
                    {rel.type}
                  </text>
                  <title>{rel.description}</title>
                </g>
              )
            })}

            {items.map((item, idx) => {
              const pos = positions[idx]
              const shortName = item.name.length > 6 ? item.name.slice(0, 6) + '…' : item.name
              return (
                <g key={item.id}>
                  <circle cx={pos.x} cy={pos.y} r={28} fill="white" stroke="#1A1A1A" strokeWidth={2.5} />
                  <text x={pos.x} y={pos.y + 7} textAnchor="middle" fontSize={22}>
                    {item.emoji}
                  </text>
                  <text
                    x={pos.x}
                    y={pos.y + 48}
                    textAnchor="middle"
                    fontSize="11"
                    fill="#1A1A1A"
                    className="font-bold"
                  >
                    {shortName}
                  </text>
                </g>
              )
            })}
          </svg>
        </div>

        {relations.length > 0 && (
          <div className="mt-3 space-y-1.5">
            <p className="text-xs font-bold text-ink-black/60">关系详情：</p>
            {relations.map((rel) => {
              const fromItem = items.find((i) => i.id === rel.fromItemId)
              const toItem = items.find((i) => i.id === rel.toItemId)
              if (!fromItem || !toItem) return null
              const borderStyle = { borderLeft: '3px solid ' + relationColors[rel.type] }
              const bgStyle = { backgroundColor: relationColors[rel.type] }
              return (
                <div
                  key={rel.id}
                  className="text-xs p-2 bg-white/60 border border-ink-black/10"
                  style={borderStyle}
                >
                  <div className="flex items-center gap-1.5">
                    <span>
                      {fromItem.emoji} {fromItem.name}
                    </span>
                    <span
                      className="font-bold px-1.5 py-0.5 text-white text-[10px]"
                      style={bgStyle}
                    >
                      {rel.type}
                    </span>
                    <span>
                      {toItem.emoji} {toItem.name}
                    </span>
                  </div>
                  <p className="mt-1 text-ink-black/60 italic">"{rel.description}"</p>
                </div>
              )
            })}
          </div>
        )}

        <motion.button
          className="w-full mt-3 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-bold border-2 border-dashed border-neon-pink/60 text-neon-pink bg-neon-pink/5"
          whileHover={{ scale: 1.01 }}
          onClick={onAddRelation}
        >
          <Plus size={14} />
          手动建立新的关系
        </motion.button>
      </div>
    </motion.div>
  )
}

function RelationEditorModal({
  editor,
  records,
  onClose,
  onConfirm,
  onChange,
}: {
  editor: {
    recordId: string
    fromItemId: string | null
    toItemId: string | null
    type: RelationType
    description: string
  }
  records: MovingRecord[]
  onClose: () => void
  onConfirm: () => void
  onChange: (e: any) => void
}) {
  const record = records.find((r) => r.id === editor.recordId)
  if (!record) return null

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[60] bg-black/40 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.9, y: 20 }}
        animate={{ scale: 1, y: 0 }}
        exit={{ scale: 0.9, y: 20 }}
        className="relative bg-white sticker-border p-6 w-full max-w-md"
        onClick={(e) => e.stopPropagation()}
      >
        <button className="absolute top-3 right-3 p-1 z-10" onClick={onClose}>
          <X size={20} className="text-ink-black/50" />
        </button>
        <h3 className="handwritten text-2xl text-ink-black mb-4 text-center">🔗 建立物品关系</h3>

        <div className="space-y-3">
          <div>
            <label className="block text-xs font-bold text-ink-black/60 mb-1.5">
              物品 A（起点）
            </label>
            <select
              className="w-full p-2 border-2 border-ink-black/50 bg-white text-sm focus:outline-none"
              value={editor.fromItemId || ''}
              onChange={(e) => onChange({ ...editor, fromItemId: e.target.value })}
            >
              <option value="">选择物品...</option>
              {record.items.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.emoji} {item.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-ink-black/60 mb-1.5">
              物品 B（终点）
            </label>
            <select
              className="w-full p-2 border-2 border-ink-black/50 bg-white text-sm focus:outline-none"
              value={editor.toItemId || ''}
              onChange={(e) => onChange({ ...editor, toItemId: e.target.value })}
            >
              <option value="">选择物品...</option>
              {record.items.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.emoji} {item.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-ink-black/60 mb-1.5">关系类型</label>
            <div className="grid grid-cols-2 gap-1.5">
              {RELATION_TYPES.map((type) => {
                const isActive = editor.type === type
                const btnClass = isActive
                  ? 'bg-neon-orange text-white border-neon-orange'
                  : 'bg-white text-ink-black/70 hover:bg-wall-cream'
                return (
                  <button
                    key={type}
                    className={
                      'text-xs py-1.5 px-2 border-2 border-ink-black/50 font-bold transition-colors ' +
                      btnClass
                    }
                    onClick={() =>
                      onChange({ ...editor, type, description: getRelationPrompt(type) })
                    }
                  >
                    {type}
                  </button>
                )
              })}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-ink-black/60 mb-1.5">
              关系故事描述
            </label>
            <textarea
              value={editor.description}
              onChange={(e) => onChange({ ...editor, description: e.target.value })}
              className="w-full h-20 p-2 border-2 border-dashed border-ink-black/30 text-sm resize-none focus:outline-none focus:border-neon-orange"
              placeholder="描述这两件物品之间的故事..."
            />
          </div>
        </div>

        <motion.button
          className="w-full mt-4 inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-alley-green text-white font-bold border-3 border-ink-black"
          style={{ boxShadow: '3px 3px 0 #1A1A1A' }}
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          onClick={onConfirm}
        >
          <Link2 size={16} />
          确认建立关系
        </motion.button>
      </motion.div>
    </motion.div>
  )
}
