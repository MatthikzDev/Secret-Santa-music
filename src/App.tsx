
import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Music2,
  Gift,
  Trophy,
  Sparkles,
  ArrowRight,
  Headphones,
  X,
  LogIn,
  LogOut,
} from 'lucide-react'

import {
  createGame,
  joinGame,
  getMyActiveGame,
  setMyAvatar,
  signInWithEmail,
  signOutUser,
} from './services/supabase/gameService'

import Lobby from './components/game/Lobby'
import AvatarPicker from './components/game/AvatarPicker'

type ModalType = 'create' | 'join' | null

type GameResult = {
  success: boolean
  game_id: string
  invite_code: string
  nickname: string
  role: 'organizer' | 'player'
  avatar_id?: string
  reconnected?: boolean
  status?: string
}

function App() {
  const [modal, setModal] = useState<ModalType>(null)
  const [nickname, setNickname] = useState('')
  const [gameCode, setGameCode] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [restoring, setRestoring] = useState(true)
  const [game, setGame] = useState<GameResult | null>(null)
  const [pendingGame, setPendingGame] = useState<GameResult | null>(null)
  const [avatarLoading, setAvatarLoading] = useState(false)

  // ============================================
  // MODE DÉVELOPPEUR
  // ============================================

  const [devLoginOpen, setDevLoginOpen] = useState(false)
  const [devEmail, setDevEmail] = useState('')
  const [devPassword, setDevPassword] = useState('')
  const [devError, setDevError] = useState('')
  const [devLoading, setDevLoading] = useState(false)
  const [devUserEmail, setDevUserEmail] = useState<string | null>(null)

  // ============================================
  // RESTAURATION DE SESSION
  // ============================================

  useEffect(() => {
    let active = true

    async function restoreGame() {
      try {
        const savedGame = await getMyActiveGame()

        if (active && savedGame) {
          setGame(savedGame as GameResult)
        }
      } catch (err) {
        console.error('Erreur de restauration :', err)
      } finally {
        if (active) setRestoring(false)
      }
    }

    restoreGame()

    return () => {
      active = false
    }
  }, [])

  // ============================================
  // CONNEXION DÉVELOPPEUR
  // ============================================

  async function handleDevLogin() {
    setDevError('')

    if (!devEmail.trim() || !devPassword) {
      setDevError('Remplis ton adresse e-mail et ton mot de passe.')
      return
    }

    setDevLoading(true)

    try {
      const user = await signInWithEmail(devEmail, devPassword)

      setDevUserEmail(user.email ?? devEmail)
      setDevPassword('')
      setDevLoginOpen(false)

      const savedGame = await getMyActiveGame()

      if (savedGame) {
        setGame(savedGame as GameResult)
      }
    } catch (err) {
      setDevError(
        err instanceof Error
          ? err.message
          : 'Impossible de se connecter.'
      )
    } finally {
      setDevLoading(false)
    }
  }

  // ============================================
  // DÉCONNEXION DÉVELOPPEUR
  // ============================================

  async function handleDevLogout() {
    setDevError('')
    setDevLoading(true)

    try {
      await signOutUser()

      setDevUserEmail(null)
      setGame(null)
      setPendingGame(null)
      setDevEmail('')
      setDevPassword('')
      setError('')
      setDevLoginOpen(false)
    } catch (err) {
      setDevError(
        err instanceof Error
          ? err.message
          : 'Impossible de se déconnecter.'
      )
    } finally {
      setDevLoading(false)
    }
  }

  // ============================================
  // OUVRIR UNE MODALE
  // ============================================

  function openModal(type: ModalType) {
    setNickname('')
    setGameCode('')
    setError('')
    setModal(type)
  }

  // ============================================
  // CRÉER / REJOINDRE UNE PARTIE
  // ============================================

  async function handleSubmit() {
    setError('')

    if (nickname.trim().length < 2) {
      setError('Ton pseudonyme doit contenir au moins 2 caractères.')
      return
    }

    if (modal === 'join' && !gameCode.trim()) {
      setError('Entre le code de la partie.')
      return
    }

    setLoading(true)

    try {
      let result: GameResult

      if (modal === 'create') {
        result = await createGame(nickname) as GameResult
      } else {
        result = await joinGame(gameCode, nickname) as GameResult
      }

      setPendingGame(result)
      setModal(null)
    } catch (err) {
      console.error(err)

      const message = err instanceof Error
        ? err.message
        : 'Une erreur est survenue.'

      if (message.includes('Invalid nickname')) {
        setError('Pseudonyme invalide : 2 à 20 caractères.')
      } else if (message.includes('Game not found')) {
        setError('Aucune partie trouvée avec ce code.')
      } else if (message.includes('Game is full')) {
        setError('Cette partie est complète.')
      } else if (message.includes('not accepting')) {
        setError('Cette partie n’accepte plus de joueurs.')
      } else if (message.includes('duplicate key')) {
        setError('Ce pseudonyme est déjà utilisé dans cette partie.')
      } else {
        setError(message)
      }
    } finally {
      setLoading(false)
    }
  }

  // ============================================
  // CONFIRMER AVATAR
  // ============================================

  async function confirmAvatar(avatarId: string) {
    if (!pendingGame) return

    setAvatarLoading(true)

    try {
      await setMyAvatar(pendingGame.game_id, avatarId)

      setGame({
        ...pendingGame,
        avatar_id: avatarId,
      })

      setPendingGame(null)
    } catch (err) {
      console.error('Erreur enregistrement avatar :', err)

      window.alert(
        "Impossible d'enregistrer ton avatar. Vérifie la connexion et réessaie."
      )
    } finally {
      setAvatarLoading(false)
    }
  }

  // ============================================
  // FERMER LE SÉLECTEUR D'AVATAR
  // ============================================

  function closeAvatarPicker() {
    confirmAvatar('pere-noel')
  }

  // ============================================
  // QUITTER LE LOBBY
  // ============================================

  function leaveLobby() {
    setGame(null)
    setError('')
  }

  // ============================================
  // ÉCRAN DE RESTAURATION
  // ============================================

  if (restoring) {
    return (
      <main className="app-shell">
        <section className="hero">
          <div className="eyebrow">
            <Sparkles size={14} />
            SECRET SANTA MUSIC
          </div>

          <h1>
            WELCOME,
            <span>BACK.</span>
          </h1>

          <p className="hero-description">
            Récupération de ta session et de ta partie...
          </p>
        </section>
      </main>
    )
  }

  // ============================================
  // SÉLECTION AVATAR
  // ============================================

  if (pendingGame) {
    return (
      <main className="app-shell">
        <AvatarPicker
          initialAvatar="pere-noel"
          onConfirm={confirmAvatar}
          onClose={closeAvatarPicker}
          loading={avatarLoading}
        />
      </main>
    )
  }

  // ============================================
  // LOBBY
  // ============================================

  if (game) {
    return (
      <Lobby
        game={game}
        onLeave={leaveLobby}
      />
    )
  }

  // ============================================
  // ACCUEIL
  // ============================================

  return (
    <main className="app-shell">
      <header className="navbar">
        <div className="brand">
          <div className="brand-icon">
            <Headphones size={22} />
          </div>

          <div className="brand-name">
            SECRET SANTA <span>MUSIC</span>
          </div>
        </div>

        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: 12,
          flexWrap: 'wrap',
        }}>
          <div className="nav-label">
            A Christmas Music Experience
          </div>

          {import.meta.env.DEV && (
            devUserEmail ? (
              <div style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
              }}>
                <span style={{
                  color: '#ffffff',
                  fontSize: 11,
                }}>
                  {devUserEmail}
                </span>

                <button
                  onClick={handleDevLogout}
                  disabled={devLoading}
                  className="action-button secondary-button"
                  style={{
                    fontSize: 12,
                    padding: '8px 12px',
                  }}
                >
                  <LogOut size={14} />
                  Déconnexion
                </button>
              </div>
            ) : (
              <button
                onClick={() => {
                  setDevError('')
                  setDevLoginOpen(true)
                }}
                className="action-button secondary-button"
                style={{
                  fontSize: 12,
                  padding: '8px 12px',
                }}
              >
                <LogIn size={14} />
                Connexion
              </button>
            )
          )}
        </div>
      </header>

      <section className="hero">
        <motion.div
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7 }}
          className="eyebrow"
        >
          <Sparkles size={14} />
          THE CHRISTMAS MUSIC GAME
          <Sparkles size={14} />
        </motion.div>

        <motion.h1
          initial={{ opacity: 0, y: 25 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.15 }}
        >
          THIS CHRISTMAS,
          <span>PLAY THE MUSIC.</span>
        </motion.h1>

        <motion.p
          className="hero-description"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.4 }}
        >
          Chaque chanson cache une identité.
          Chaque réponse peut changer le classement.
          Découvrez qui connaît vraiment les goûts musicaux
          de ses amis.
        </motion.p>

        <motion.div
          className="hero-actions"
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.55 }}
        >
          <button
            className="action-button primary-button"
            onClick={() => openModal('create')}
          >
            <Gift size={19} />
            Créer une partie
            <ArrowRight size={17} />
          </button>

          <button
            className="action-button secondary-button"
            onClick={() => openModal('join')}
          >
            Rejoindre une partie
          </button>
        </motion.div>

        {error && !modal && (
          <p className="modal-error">{error}</p>
        )}
      </section>

      <section className="features">
        <motion.article
          className="feature-card"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.65 }}
        >
          <div className="feature-icon">
            <Music2 size={22} />
          </div>

          <h3>Music reveals everything</h3>

          <p>
            Des chansons choisies par tes amis.
            À toi de retrouver leur propriétaire.
          </p>
        </motion.article>

        <motion.article
          className="feature-card"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.8 }}
        >
          <div className="feature-icon">
            <Sparkles size={22} />
          </div>

          <h3>Moments of surprise</h3>

          <p>
            Des révélations, des surprises et une
            cérémonie de distinctions unique.
          </p>
        </motion.article>

        <motion.article
          className="feature-card"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.95 }}
        >
          <div className="feature-icon">
            <Trophy size={22} />
          </div>

          <h3>Who will be the winner?</h3>

          <p>
            Accumule les points et tente de terminer
            sur la première marche du podium.
          </p>
        </motion.article>
      </section>

      <footer className="footer">
        MADE FOR FRIENDS · POWERED BY MUSIC · CHRISTMAS EDITION
      </footer>

      {/* ============================================
          MODALE CONNEXION DÉVELOPPEUR
      ============================================ */}

      {import.meta.env.DEV && (
        <AnimatePresence>
          {devLoginOpen && (
            <motion.div
              className="modal-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => !devLoading && setDevLoginOpen(false)}
            >
              <motion.div
                className="modal"
                initial={{ opacity: 0, scale: 0.95, y: 15 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95 }}
                onClick={(event) => event.stopPropagation()}
              >
                <div style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}>
                  <h2>Connexion développeur</h2>

                  <button
                    aria-label="Fermer"
                    disabled={devLoading}
                    onClick={() => setDevLoginOpen(false)}
                    style={{
                      background: 'transparent',
                      color: 'white',
                      border: 0,
                    }}
                  >
                    <X />
                  </button>
                </div>

                <p>
                  Connecte un compte Supabase de test.
                </p>

                <input
                  type="email"
                  placeholder="Adresse e-mail"
                  value={devEmail}
                  onChange={(event) => setDevEmail(event.target.value)}
                  disabled={devLoading}
                />

                <input
                  type="password"
                  placeholder="Mot de passe"
                  value={devPassword}
                  onChange={(event) => setDevPassword(event.target.value)}
                  disabled={devLoading}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                      handleDevLogin()
                    }
                  }}
                />

                {devError && (
                  <p className="modal-error">
                    {devError}
                  </p>
                )}

                <div className="modal-actions">
                  <button
                    className="action-button secondary-button"
                    onClick={() => setDevLoginOpen(false)}
                    disabled={devLoading}
                  >
                    Annuler
                  </button>

                  <button
                    className="action-button primary-button"
                    onClick={handleDevLogin}
                    disabled={devLoading}
                  >
                    {devLoading ? 'Connexion...' : 'Se connecter'}
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      )}

      {/* ============================================
          MODALE CRÉATION / PARTICIPATION
      ============================================ */}

      <AnimatePresence>
        {modal && (
          <motion.div
            className="modal-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => !loading && setModal(null)}
          >
            <motion.div
              className="modal"
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95 }}
              onClick={(event) => event.stopPropagation()}
            >
              <div style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}>
                <h2>
                  {modal === 'create'
                    ? 'Créer une partie'
                    : 'Rejoindre une partie'}
                </h2>

                <button
                  aria-label="Fermer"
                  disabled={loading}
                  onClick={() => setModal(null)}
                  style={{
                    background: 'transparent',
                    color: 'white',
                    border: 0,
                  }}
                >
                  <X />
                </button>
              </div>

              <p>
                {modal === 'create'
                  ? 'Prépare ta soirée musicale et invite tes amis.'
                  : 'Entre le code communiqué par ton organisateur.'}
              </p>

              <input
                placeholder="Ton pseudonyme"
                value={nickname}
                maxLength={20}
                disabled={loading}
                onChange={(event) => setNickname(event.target.value)}
              />

              {modal === 'join' && (
                <input
                  placeholder="Code de la partie"
                  value={gameCode}
                  maxLength={12}
                  disabled={loading}
                  onChange={(event) =>
                    setGameCode(event.target.value.toUpperCase())
                  }
                />
              )}

              {error && (
                <p className="modal-error">{error}</p>
              )}

              <div className="modal-actions">
                <button
                  className="action-button secondary-button"
                  disabled={loading}
                  onClick={() => setModal(null)}
                >
                  Annuler
                </button>

                <button
                  className="action-button primary-button"
                  disabled={loading}
                  onClick={handleSubmit}
                >
                  {loading ? 'Connexion...' : 'Continuer'}
                  {!loading && <ArrowRight size={16} />}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  )
}

export default App
