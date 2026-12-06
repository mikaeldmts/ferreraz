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
                      ? 'border-brasa-500 bg-brasa-500 text-zinc-950 shadow-lg shadow-brasa-600/25'
                      : 'border-zinc-800 bg-zinc-900/70 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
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
