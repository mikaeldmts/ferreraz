import type { Category } from '../../lib/types'

interface CategoryBarProps {
  categories: Category[]
  activeId: string
  onSelect: (id: string) => void
}

export default function CategoryBar({ categories, activeId, onSelect }: CategoryBarProps) {
  if (categories.length === 0) return null

  return (
    <div className="sticky top-0 z-30 border-b border-zinc-800/80 bg-zinc-950/90 backdrop-blur-md">
      <nav className="mx-auto max-w-3xl">
        <ul className="no-scrollbar flex gap-2 overflow-x-auto px-4 py-3">
          {categories.map((category) => {
            const active = category.id === activeId
            return (
              <li key={category.id} className="shrink-0">
                <button
                  type="button"
                  onClick={() => onSelect(category.id)}
                  className={`flex items-center gap-1.5 whitespace-nowrap rounded-full border px-3.5 py-2 text-[13px] font-medium transition ${
                    active
                      ? 'border-toca-300/60 bg-gradient-to-b from-toca-400 to-toca-600 text-zinc-950 shadow-lg shadow-toca-700/30'
                      : 'border-zinc-800 bg-zinc-900/70 text-zinc-400 hover:border-toca-500/40 hover:text-toca-200'
                  }`}
                  aria-pressed={active}
                >
                  {category.emoji && <span aria-hidden="true">{category.emoji}</span>}
                  {category.name}
                </button>
              </li>
            )
          })}
        </ul>
      </nav>
    </div>
  )
}
