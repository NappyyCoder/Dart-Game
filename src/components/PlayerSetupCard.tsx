import { useEffect, useRef, useState } from 'react'
import {
  ACCENTS,
  AVATAR_LABELS,
  CHANT_PRESETS,
  CLASSIC_AVATAR_IDS,
  FUNNY_AVATAR_IDS,
  HAND_OPTIONS,
  HOME_PRESETS,
  TAG_PRESETS,
  randomLook,
  resizeAvatarFile,
} from '../game/profile'
import type { RosterPlayer } from '../game/roster'
import { CardBgPicker } from './CardBgPicker'
import { PlayerAvatar, PlayerTag } from './PlayerAvatar'

const ACCENT_NAMES = ['Brass', 'Ember', 'Teal', 'Neon', 'Ice', 'Green', 'Amber', 'Violet']

interface PlayerSetupCardProps {
  player: RosterPlayer
  index: number
  isFirst: boolean
  isSolo: boolean
  canRemove: boolean
  open: boolean
  onToggle: () => void
  onChange: (patch: Partial<RosterPlayer>) => void
  onFirst: () => void
  onRemove: () => void
}

export function PlayerSetupCard({
  player,
  index,
  isFirst,
  isSolo,
  canRemove,
  open,
  onToggle,
  onChange,
  onFirst,
  onRemove,
}: PlayerSetupCardProps) {
  const fileRef = useRef<HTMLInputElement>(null)
  const [photoError, setPhotoError] = useState<string | null>(null)
  const [photoBusy, setPhotoBusy] = useState(false)
  const [pictureTab, setPictureTab] = useState<'funny' | 'classic'>(() =>
    (CLASSIC_AVATAR_IDS as readonly string[]).includes(player.avatarId) ? 'classic' : 'funny',
  )
  const pictureIds = pictureTab === 'funny' ? FUNNY_AVATAR_IDS : CLASSIC_AVATAR_IDS
  const cardRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open || !cardRef.current) return
    cardRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }, [open])

  const pickPhoto = async (file: File | undefined) => {
    if (!file) return
    setPhotoBusy(true)
    setPhotoError(null)
    try {
      const avatarImage = await resizeAvatarFile(file)
      onChange({ avatarImage })
    } catch (err) {
      setPhotoError(err instanceof Error ? err.message : "Couldn't use that photo.")
    } finally {
      setPhotoBusy(false)
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  return (
    <div
      ref={cardRef}
      className={`player-card ${isFirst ? 'goes-first' : ''} ${open ? 'editing' : ''}`}
      onClick={(e) => {
        if (open) return
        const target = e.target as HTMLElement
        if (target.closest('button, input, textarea, label, a, .accent-row, .player-actions')) return
        onToggle()
      }}
    >
      <div className="player-row">
        <button
          type="button"
          className="avatar-launcher"
          aria-expanded={open}
          aria-label={`Customize ${player.name || `player ${index + 1}`}`}
          onClick={onToggle}
        >
          <PlayerAvatar look={player} name={player.name} size={52} />
        </button>
        <div className="player-fields">
          <input
            value={player.name}
            aria-label={`${player.name || 'Player'} name`}
            autoComplete="off"
            onChange={(e) => onChange({ name: e.target.value })}
            onFocus={() => {
              if (!open) onToggle()
            }}
          />
          <div className="player-meta-row">
            {player.tag.trim() ? (
              <PlayerTag tag={player.tag} accent={player.accent} />
            ) : (
              <span className="tag-empty">No tag yet</span>
            )}
            <button
              type="button"
              className={`customize-chip ${open ? 'open' : ''}`}
              aria-expanded={open}
              onClick={onToggle}
            >
              {open ? 'Editing' : 'Customize'}
            </button>
          </div>
          <div className="accent-row" role="radiogroup" aria-label="Tag color">
            {ACCENTS.map((accent, accentIndex) => (
              <button
                key={accent}
                type="button"
                role="radio"
                aria-checked={player.accent === accent}
                aria-label={ACCENT_NAMES[accentIndex] ?? 'Color'}
                className={`accent-dot ${player.accent === accent ? 'selected' : ''}`}
                style={{ background: accent }}
                onClick={() => onChange({ accent })}
              />
            ))}
          </div>
        </div>
        {!isSolo && (
          <div className="player-actions">
            <button
              type="button"
              className={`ghost first-pick ${isFirst ? 'active' : ''}`}
              onClick={onFirst}
              disabled={!player.name.trim()}
            >
              {isFirst ? '1st' : 'Set 1st'}
            </button>
            <button type="button" className="ghost" onClick={onRemove} disabled={!canRemove}>
              Remove
            </button>
          </div>
        )}
      </div>

      {open && (
        <div className="look-editor">
          <div className="look-block look-picture">
            <p className="look-label">Picture</p>
            <div className="picture-tabs" role="tablist" aria-label="Picture sets">
              <button
                type="button"
                role="tab"
                aria-selected={pictureTab === 'funny'}
                className={`picture-tab ${pictureTab === 'funny' ? 'active' : ''}`}
                onClick={() => setPictureTab('funny')}
              >
                Funny
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={pictureTab === 'classic'}
                className={`picture-tab ${pictureTab === 'classic' ? 'active' : ''}`}
                onClick={() => setPictureTab('classic')}
              >
                Classic
              </button>
            </div>
            <div className="avatar-choices" role="listbox" aria-label="Built-in pictures">
              {pictureIds.map((id) => {
                const selected = !player.avatarImage && player.avatarId === id
                return (
                  <button
                    key={id}
                    type="button"
                    role="option"
                    aria-selected={selected}
                    className={`avatar-choice ${selected ? 'selected' : ''}`}
                    title={AVATAR_LABELS[id]}
                    aria-label={AVATAR_LABELS[id]}
                    onClick={() => onChange({ avatarId: id, avatarImage: null })}
                  >
                    <PlayerAvatar
                      look={{ ...player, avatarId: id, avatarImage: null }}
                      name={AVATAR_LABELS[id]}
                      size={46}
                    />
                  </button>
                )
              })}
            </div>
            <div className="look-actions">
              <label className="look-upload">
                {photoBusy ? 'Working…' : player.avatarImage ? 'Replace photo' : 'Upload photo'}
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*"
                  hidden
                  onChange={(e) => void pickPhoto(e.target.files?.[0])}
                />
              </label>
              {player.avatarImage && (
                <button
                  type="button"
                  className="ghost look-clear"
                  onClick={() => onChange({ avatarImage: null })}
                >
                  Use picture
                </button>
              )}
              <button
                type="button"
                className="ghost look-clear"
                onClick={() => onChange(randomLook())}
              >
                Shuffle look
              </button>
            </div>
            {photoError && <p className="look-error">{photoError}</p>}
          </div>

          <div className="look-block look-tag">
            <label className="look-label" htmlFor={`player-tag-${index}`}>
              Tag
            </label>
            <input
              id={`player-tag-${index}`}
              className="tag-input"
              value={player.tag}
              maxLength={16}
              placeholder="ACE"
              autoComplete="off"
              aria-label={`${player.name || 'Player'} tag`}
              onChange={(e) => onChange({ tag: e.target.value.slice(0, 16) })}
            />
            <div className="tag-presets">
              {TAG_PRESETS.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  className={`tag-preset ${player.tag.trim().toUpperCase() === tag ? 'selected' : ''}`}
                  onClick={() => onChange({ tag })}
                >
                  {tag}
                </button>
              ))}
            </div>
            <label className="look-label" htmlFor={`player-chant-${index}`}>
              Walk-up line
            </label>
            <input
              id={`player-chant-${index}`}
              className="tag-input chant-input"
              value={player.chant}
              maxLength={42}
              placeholder="Watch this"
              autoComplete="off"
              aria-label={`${player.name || 'Player'} walk-up line`}
              onChange={(e) => onChange({ chant: e.target.value.slice(0, 42) })}
            />
            <div className="tag-presets">
              {CHANT_PRESETS.map((chant) => (
                <button
                  key={chant}
                  type="button"
                  className={`tag-preset ${player.chant.trim().toLowerCase() === chant.toLowerCase() ? 'selected' : ''}`}
                  onClick={() => onChange({ chant })}
                >
                  {chant}
                </button>
              ))}
            </div>
            <p className="look-label hand-label">Throwing hand</p>
            <div className="picture-tabs" role="radiogroup" aria-label="Throwing hand">
              {HAND_OPTIONS.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  role="radio"
                  aria-checked={player.hand === option.id}
                  className={`picture-tab ${player.hand === option.id ? 'active' : ''}`}
                  onClick={() => onChange({ hand: option.id })}
                >
                  {option.label}
                </button>
              ))}
            </div>
            <label className="look-label" htmlFor={`player-home-${index}`}>
              Home board
            </label>
            <input
              id={`player-home-${index}`}
              className="tag-input chant-input"
              value={player.home}
              maxLength={24}
              placeholder="The corner pub"
              autoComplete="off"
              aria-label={`${player.name || 'Player'} home board`}
              onChange={(e) => onChange({ home: e.target.value.slice(0, 24) })}
            />
            <div className="tag-presets">
              {HOME_PRESETS.map((home) => (
                <button
                  key={home}
                  type="button"
                  className={`tag-preset ${player.home.trim().toLowerCase() === home.toLowerCase() ? 'selected' : ''}`}
                  onClick={() => onChange({ home })}
                >
                  {home}
                </button>
              ))}
            </div>
          </div>

          <div className="look-block look-card-bg">
            <CardBgPicker value={player.cardBg} onChange={(cardBg) => onChange({ cardBg })} />
          </div>
        </div>
      )}
    </div>
  )
}
