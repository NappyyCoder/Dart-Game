import { useEffect, useState } from 'react'
import { armedBlurb, getCard, heatLabel } from '../game/house'
import { playCard, playHeat } from '../game/sounds'
import type { CardMoment, Player } from '../game/types'
import './HouseCards.css'

interface HouseHandProps {
  player: Player
  players: Player[]
  disabled: boolean
  onPlay: (uid: string, targetIndex: number | null) => void
}

export function HouseHand({ player, players, disabled, onPlay }: HouseHandProps) {
  const [aim, setAim] = useState<string | null>(null)
  const aimed = player.cards.find((card) => card.uid === aim) ?? null
  const aimedCard = aimed ? getCard(aimed.cardId) : null
  const targets =
    aimedCard?.needsTarget === 'any'
      ? players.map((other, index) => ({ other, index }))
      : players
          .map((other, index) => ({ other, index }))
          .filter(({ other }) => other.id !== player.id)
  const armedLine = armedBlurb(player.armed)

  useEffect(() => {
    setAim(null)
  }, [player.id, player.cards.length, player.armed?.cardId])

  const play = (uid: string, targetIndex: number | null) => {
    onPlay(uid, targetIndex)
    setAim(null)
  }

  return (
    <section className={`house-hand heat-level-${Math.min(5, player.heat)}`} aria-label="Card hand">
      <div className="house-hand-top">
        <div>
          <p className="house-kicker">Your cards · {player.cards.length}/3</p>
          <p className="house-action-line">Tap a card to use it · then throw</p>
          <HeatMeter heat={player.heat} />
        </div>
        {armedLine && <p className="armed-chip waiting">Waiting for a dart · {armedLine}</p>}
      </div>

      {aimed && aimedCard ? (
        <div className="aim-row">
          <p>
            {aimedCard.name}
            {aimedCard.needsTarget === 'any' ? ' — who throws next?' : ' — who gets it?'}
          </p>
          <div className="aim-targets">
            {targets.map(({ other, index }) => (
              <button key={other.id} type="button" className="aim-target" onClick={() => play(aimed.uid, index)}>
                {other.name}
              </button>
            ))}
            <button type="button" className="aim-target cancel" onClick={() => setAim(null)}>
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <div className="card-row" role="list">
          {player.cards.length === 0 && (
            <p className="hand-empty">No cards yet — you’ll draw one when your next turn starts.</p>
          )}
          {player.cards.map((held, index) => {
            const card = getCard(held.cardId)
            const timingLabel = card.timing === 'arm' ? 'Arm' : 'Play now'
            return (
              <button
                key={held.uid}
                type="button"
                role="listitem"
                className={`house-card rarity-${card.rarity} fan-${index} timing-${card.timing}`}
                disabled={disabled}
                onClick={() => {
                  if (card.needsTarget) {
                    setAim(held.uid)
                    return
                  }
                  play(held.uid, null)
                }}
              >
                {held.fresh && <span className="card-new">New</span>}
                <span className={`card-timing timing-${card.timing}`}>{timingLabel}</span>
                <span className="card-rarity">{card.rarity}</span>
                <span className="card-name">{card.name}</span>
                <span className="card-kicker">{card.kicker}</span>
                <span className="card-rule">{card.rule}</span>
              </button>
            )
          })}
        </div>
      )}
      <p className="house-hint">Max 3 cards · play any or all this visit · arm cards wait for a dart</p>
    </section>
  )
}

export function HeatMeter({ heat }: { heat: number }) {
  const label = heatLabel(heat)
  return (
    <div className={`heat-meter ${label ? 'lit' : ''}`} aria-label={label ? `${label}, heat ${heat} of 5` : 'No heat'}>
      {Array.from({ length: 5 }, (_, index) => (
        <span key={index} className={index < heat ? 'flame on' : 'flame'} />
      ))}
      <span className="heat-name">{label ?? 'Cold'}</span>
    </div>
  )
}

export function CardMomentBanner({
  moment,
  sound,
}: {
  moment: CardMoment | null
  sound: boolean
}) {
  const [visible, setVisible] = useState<CardMoment | null>(null)

  useEffect(() => {
    setVisible(moment)
    if (!moment) return
    if (sound) {
      if (moment.tone === 'heat') playHeat()
      else playCard()
    }
    const ms = moment.tone === 'heat' || moment.rarity === 'legendary' ? 3200 : 2600
    const timer = window.setTimeout(() => {
      setVisible((current) => (current?.id === moment.id ? null : current))
    }, ms)
    return () => window.clearTimeout(timer)
  }, [moment, sound])

  if (!visible) return null

  return (
    <button
      type="button"
      className={`card-moment tone-${visible.tone} rarity-${visible.rarity}`}
      onClick={() => setVisible(null)}
    >
      <span className="card-moment-kicker">
        {visible.playerName} · {visible.rarity}
      </span>
      <strong>{visible.title}</strong>
      <span>{visible.line}</span>
    </button>
  )
}
