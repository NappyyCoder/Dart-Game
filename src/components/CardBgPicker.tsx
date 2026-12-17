import {
  CARD_BACKGROUND_INFO,
  COOL_CARD_BACKGROUNDS,
  FUNNY_CARD_BACKGROUNDS,
  type CardBackgroundId,
} from '../game/cardBackgrounds'
import './CardBgPicker.css'

interface CardBgPickerProps {
  value: string
  onChange: (id: CardBackgroundId) => void
  compact?: boolean
}

export function CardBgPicker({ value, onChange, compact = false }: CardBgPickerProps) {
  const selected = (CARD_BACKGROUND_INFO[value as CardBackgroundId] ? value : 'brass-oak') as CardBackgroundId
  const info = CARD_BACKGROUND_INFO[selected]

  return (
    <div className={`card-bg-picker ${compact ? 'compact' : ''}`}>
      {!compact && (
        <>
          <p className="look-label">Turn card</p>
          <p className="card-bg-blurb">
            {info.label} — {info.blurb}
          </p>
        </>
      )}
      <p className="card-bg-group-label">Funny</p>
      <div className="card-bg-grid" role="listbox" aria-label="Funny turn card backgrounds">
        {FUNNY_CARD_BACKGROUNDS.map((id) => (
          <CardBgSwatch key={id} id={id} selected={selected === id} onSelect={onChange} />
        ))}
      </div>
      <p className="card-bg-group-label">Cool</p>
      <div className="card-bg-grid" role="listbox" aria-label="Cool turn card backgrounds">
        {COOL_CARD_BACKGROUNDS.map((id) => (
          <CardBgSwatch key={id} id={id} selected={selected === id} onSelect={onChange} />
        ))}
      </div>
      {compact && <p className="card-bg-blurb compact-blurb">{info.blurb}</p>}
    </div>
  )
}

function CardBgSwatch({
  id,
  selected,
  onSelect,
}: {
  id: CardBackgroundId
  selected: boolean
  onSelect: (id: CardBackgroundId) => void
}) {
  const info = CARD_BACKGROUND_INFO[id]
  return (
    <button
      type="button"
      role="option"
      aria-selected={selected}
      className={`card-bg-swatch ${selected ? 'selected' : ''} card-bg-${id}`}
      title={`${info.label} — ${info.blurb}`}
      aria-label={info.label}
      onClick={() => onSelect(id)}
    >
      <span className="card-bg-swatch-label">{info.label}</span>
    </button>
  )
}
