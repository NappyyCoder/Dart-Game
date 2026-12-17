import { SetupScreen } from './components/SetupScreen'
import { GameScreen } from './components/GameScreen'
import { useGame } from './hooks/useGame'
import './App.css'

export default function App() {
  const game = useGame()
  const ambiance =
    game.state.settings.gameMode === 'pub-night' || game.state.settings.boardTheme === 'pub'
      ? 'pub-ambiance'
      : game.state.settings.gameMode === 'smoke-session' || game.state.settings.boardTheme === 'smoke'
        ? 'smoke-ambiance'
        : ''

  if (game.state.phase === 'setup') {
    return (
      <div className={`app-shell ${ambiance}`}>
        <SetupScreen initialSettings={game.state.settings} onStart={game.startMatch} />
      </div>
    )
  }

  return (
    <div className={`app-shell ${ambiance}`}>
      <GameScreen
        state={game.state}
        checkoutHint={game.checkoutHint}
        highlightSegments={game.highlightSegments}
        onHit={game.throwSegment}
        onMiss={game.throwMiss}
        onUndo={game.undo}
        onDismissOverlay={game.dismissOverlayAndContinue}
        onDismissDrink={game.dismissDrinkEvent}
        onDismissSmoke={game.dismissSmokeEvent}
        onRematch={game.rematch}
        onResetSetup={game.resetToSetup}
        onGoToSetup={game.goToSetup}
        onThemeChange={game.setBoardTheme}
        onCorrectScore={game.correctScore}
        onPlayCard={game.playCard}
        onUpdateLook={game.updatePlayerLook}
        onDismissMilestone={game.dismissMilestone}
        canUndo={game.canUndo}
      />
    </div>
  )
}
