import type { PackedItem, PackingItemTemplate, ItemCategory, RelationType } from '@/types'

const categoryRelations: Record<ItemCategory, ItemCategory[]> = {
  '家具': ['家具', '文具', '厨房用品'],
  '衣物': ['衣物', '纪念品'],
  '文具': ['文具', '玩具', '家具', '纪念品'],
  '玩具': ['玩具', '文具', '纪念品'],
  '纪念品': ['纪念品', '衣物', '玩具', '文具', '家具', '厨房用品'],
  '厨房用品': ['厨房用品', '家具', '纪念品'],
}

const relationPrompts: Record<RelationType, string[]> = {
  '同属一个人': [
    '这两件都是你常用的东西吗？它们陪你走过了什么？',
    '这两件都是谁的东西？它们一起见证了什么？',
  ],
  '来自同一个家': [
    '它们都来自哪一个家？那个家有什么特别的？',
    '是哪次搬家把它们一起带走的？',
  ],
  '同一段回忆': [
    '这两件东西让你想起的是同一件事吗？',
    '它们共同勾起了哪段回忆？',
  ],
  '经常一起用': [
    '这两件平时是怎么搭配用的？',
    '用它们的时候，你在做什么？',
  ],
  '先后使用': [
    '先用的哪件？后来为什么换成另一件？',
    '它们的顺序里藏着什么故事？',
  ],
  '其他': [
    '这件和刚才那件有什么关系？',
    '你觉得这两件东西之间有什么联系？',
  ],
}

export function getRelationPrompt(type: RelationType): string {
  const prompts = relationPrompts[type] || relationPrompts['其他']
  return prompts[Math.floor(Math.random() * prompts.length)]
}

export function recommendRelatedItem(
  recentItem: PackedItem | PackingItemTemplate,
  availableItems: PackingItemTemplate[],
  alreadyPacked: PackedItem[],
): PackingItemTemplate | null {
  if (availableItems.length === 0) return null

  const recentCategory = recentItem.category
  const relatedCategories = categoryRelations[recentCategory] || [recentCategory]
  const packedIds = new Set(alreadyPacked.map((i) => i.templateId))
  const candidates = availableItems.filter(
    (item) => !packedIds.has(item.id) && relatedCategories.includes(item.category),
  )

  if (candidates.length > 0) {
    return candidates[Math.floor(Math.random() * candidates.length)]
  }

  return availableItems[Math.floor(Math.random() * availableItems.length)]
}

export function getRelationTypeSuggestions(
  fromItem: PackedItem | PackingItemTemplate,
  toItem: PackedItem | PackingItemTemplate,
): RelationType[] {
  const suggestions: RelationType[] = []
  if (fromItem.category === toItem.category) {
    suggestions.push('同属一个人')
    suggestions.push('同一段回忆')
  }
  if (
    (fromItem.category === '家具' && toItem.category === '厨房用品') ||
    (fromItem.category === '厨房用品' && toItem.category === '家具')
  ) {
    suggestions.push('经常一起用')
  }
  if (
    (fromItem.category === '文具' && toItem.category === '玩具') ||
    (fromItem.category === '玩具' && toItem.category === '文具')
  ) {
    suggestions.push('同一段回忆')
  }
  if (
    (fromItem.category === '衣物' && toItem.category === '纪念品') ||
    (fromItem.category === '纪念品' && toItem.category === '衣物')
  ) {
    suggestions.push('来自同一个家')
  }
  suggestions.push('其他')
  const unique = Array.from(new Set(suggestions))
  return unique.length > 1 ? unique.slice(0, -1) : suggestions
}
