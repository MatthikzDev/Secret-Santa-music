import { useCallback, useEffect, useRef, useState } from 'react'
import {
  Headphones,
  Music2,
  Play,
  RefreshCw,
  ShieldCheck,
  LoaderCircle,
  Pause,
  Disc3,
  ExternalLink,
  LogOut,
  Square,
  CheckCircle2,
  LockKeyhole,
  Crown,
  Vote,
  Users,
} from 'lucide-react'

import {
  getCurrentRound,
  getCurrentRoundForOrganizer,
  leaveGame,
  setRoundPlayback,
  syncRoundPlayback,
  openRoundVoting,
  getRoundPlayers,
  getMyRoundSecret,
  getMyRoundVote,
  submitRoundVote,
  getRoundVoteStatus,
  revealRoundResults,
  getRoundReveal,
  getMyRoundResult,
  startNextRound,
  type PlaybackAction,
  type RoundPlayer,
  type MyRoundResult,
} from '../../services/supabase/gameService'

import { supabase } from '../../services/supabase/client'

type GameRoundData = {
  round_id: string
  round_number: number
  music_url: string
  title?: string | null
  artist?: string | null
  owner_user_id?: string | null
  status: 'playing' | 'voting' | 'reveal' | 'completed'
  playback_status?: string
  playback_position_seconds?: number
  playback_started_at?: string | null
  playback_updated_at?: string | null
  playback_duration_seconds?: number
}

type GameRoundProps = {
  gameId: string
  isOrganizer: boolean
  onLeave: () => void
  onGameCompleted?: () => void
}

type MusicProvider =
  | { type: 'youtube'; videoId: string; externalUrl: string }
  | { type: 'unknown'; externalUrl: string }


type RevealVariant = 'correct' | 'fastest' | 'wrong' | 'first-wrong'

const revealComments: Record<RevealVariant, string[]> = {
  correct: [
    'Bravo ! Tu as trouvé le propriétaire !',
    'Bien joué, tu connais vraiment tes amis !',
    'Quelle intuition, c’était bien la bonne personne !',
    'Rien ne t’échappe, bravo !',
    'Tu as l’oreille et l’instinct !',
    'En plein dans le mille !',
    'Tu as percé le mystère de cette musique !',
    'Bien joué Sherlock, enquête résolue !',
    'Une réponse qui mérite des applaudissements !',
    'Tu connais les goûts musicaux de tout le monde !',
    'Pas mal du tout, tu as vu juste !',
    'C’était la bonne personne, félicitations !',
    'Tu as réussi à démasquer le coupable !',
    'Ton instinct musical ne t’a pas trahi !',
    'Encore une bonne intuition !',
    'Tu as suivi la bonne piste !',
    'Tu n’es pas venu pour écouter de la musique seulement !',
    'Mission accomplie, bien joué !',
    'Tu as trouvé qui se cachait derrière ce morceau !',
    'Un sans-faute sur cette manche !',
  ],
  fastest: [
    'INCROYABLE ! Tu as été le premier !',
    'Même pas le temps de réfléchir, déjà trouvé !',
    'Quelle vitesse, Flash n’a qu’à bien se tenir !',
    'Tu as dégainé plus vite que ton ombre !',
    'Le détective le plus rapide de la soirée !',
    'Ton cerveau était déjà en avance !',
    'Réponse express, bravo !',
    'Tu n’as laissé aucune chance aux autres !',
    'Record de vitesse sur cette manche !',
    'Tu étais prêt avant même que la question arrive !',
    'La rapidité ET la bonne réponse, quel combo !',
    'Tu as littéralement grillé tout le monde !',
    'Les autres n’avaient même pas fini de réfléchir !',
    'Un éclair dans le classement !',
    'Tu as été plus rapide que le Wi-Fi !',
    'Pas de doute, tu étais en mission !',
    'Première réponse, première victoire !',
    'Tu as frappé avant tout le monde !',
    'Ton instinct a fonctionné à la vitesse de la lumière !',
    'Le roi ou la reine du buzzer !',
  ],
  wrong: [
    'Oups… ce n’était pas la bonne personne !',
    'Raté ! Mais belle tentative !',
    'Pas cette fois, malheureusement !',
    'Tu étais sur une mauvaise piste !',
    'Dommage, ce n’était pas lui !',
    'Ton instinct t’a joué un petit tour !',
    'On ne peut pas toujours avoir raison !',
    'Presque… enfin, pas vraiment !',
    'Cette fois, la musique t’a piégé !',
    'Mauvaise enquête, détective !',
    'Ce n’était pas le bon suspect !',
    'Tu feras mieux à la prochaine manche !',
    'Une tentative courageuse, mais ratée !',
    'Ton intuition avait pris des vacances !',
    'Ce n’était pas le bon casting !',
    'Tu as tenté, c’est déjà ça !',
    'Le mystère reste entier pour toi !',
    'Pas de points cette fois, mais rien n’est perdu !',
    'Il va falloir revoir tes enquêtes musicales !',
    'La prochaine sera peut-être la bonne !',
  ],
  'first-wrong': [
    'Bravo ! Tu as été le premier à te tromper !',
    'Une rapidité incroyable… pour une mauvaise réponse !',
    'Félicitations, tu remportes le trophée de l’erreur !',
    'Flash a répondu… mais Flash s’est trompé !',
    'Tu n’as pas trouvé le propriétaire, mais tu as trouvé la mauvaise réponse plus vite que tout le monde !',
    'Premier à répondre, premier à se planter !',
    'Quelle confiance ! Quelle erreur !',
    'Tu as foncé droit dans le mur !',
    'Au moins, tu n’as pas hésité !',
    'Le mauvais suspect, mais le bon timing !',
    'Tu viens d’inventer le speedrun de la mauvaise réponse !',
    'Ton instinct était rapide, mais complètement perdu !',
    'Les autres réfléchissaient encore, toi tu étais déjà dans l’erreur !',
    'Une performance… dont on se souviendra !',
    'Tu as gagné la course, mais pas la manche !',
    'Félicitations, le trophée en carton est à toi !',
    'La confiance était à 100 %, la précision à 0 % !',
    'Tu as pris une longueur d’avance… dans la mauvaise direction !',
    'Même Google aurait demandé une vérification !',
    'Au moins, tu as été le premier à nous faire rire !',
  ],
}

function pickRevealComment(variant: RevealVariant, previous: string | null) {
  const choices = revealComments[variant].filter((comment) => comment !== previous)
  const pool = choices.length > 0 ? choices : revealComments[variant]
  return pool[Math.floor(Math.random() * pool.length)]
}

type YouTubePlayer = {
  playVideo: () => void
  pauseVideo: () => void
  stopVideo: () => void
  seekTo: (seconds: number, allowSeekAhead: boolean) => void
  getCurrentTime: () => number
  getPlayerState: () => number
  destroy: () => void
}

declare global {
  interface Window {
    YT?: {
      Player: new (
        element: HTMLElement,
        options: {
          width?: string | number
          height?: string | number
          videoId?: string
          playerVars?: Record<string, number | string>
          events?: {
            onReady?: (event: { target: YouTubePlayer }) => void
            onStateChange?: (event: { data: number }) => void
            onError?: (event: { data: number }) => void
          }
        }
      ) => YouTubePlayer
      PlayerState: {
        UNSTARTED: number
        ENDED: number
        PLAYING: number
        PAUSED: number
        BUFFERING: number
        CUED: number
      }
    }
    onYouTubeIframeAPIReady?: () => void
  }
}

let youtubeApiPromise: Promise<void> | null = null

function loadYouTubeApi(): Promise<void> {
  if (window.YT?.Player) return Promise.resolve()
  if (youtubeApiPromise) return youtubeApiPromise

  youtubeApiPromise = new Promise((resolve, reject) => {
    const existingScript = document.querySelector(
      'script[src="https://www.youtube.com/iframe_api"]'
    )

    const previousCallback = window.onYouTubeIframeAPIReady

    window.onYouTubeIframeAPIReady = () => {
      previousCallback?.()
      resolve()
    }

    if (!existingScript) {
      const script = document.createElement('script')
      script.src = 'https://www.youtube.com/iframe_api'
      script.async = true

      script.onerror = () => {
        youtubeApiPromise = null
        reject(new Error('Impossible de charger le lecteur YouTube.'))
      }

      document.head.appendChild(script)
    }
  })

  return youtubeApiPromise
}

function getMusicProvider(url: string): MusicProvider {
  try {
    const parsed = new URL(url)
    const hostname = parsed.hostname.replace(/^www\./, '')

    if (
      hostname === 'youtu.be' ||
      hostname === 'youtube.com' ||
      hostname.endsWith('.youtube.com') ||
      hostname === 'youtube-nocookie.com' ||
      hostname.endsWith('.youtube-nocookie.com')
    ) {
      let videoId = ''

      if (hostname === 'youtu.be') {
        videoId = parsed.pathname.split('/').filter(Boolean)[0] || ''
      } else {
        videoId =
          parsed.searchParams.get('v') ||
          parsed.pathname.match(/\/(?:embed|shorts|live)\/([^/?]+)/)?.[1] ||
          ''
      }

      if (/^[a-zA-Z0-9_-]{11}$/.test(videoId)) {
        return {
          type: 'youtube',
          videoId,
          externalUrl: `https://www.youtube.com/watch?v=${videoId}`,
        }
      }
    }

    return { type: 'unknown', externalUrl: parsed.href }
  } catch {
    return { type: 'unknown', externalUrl: url }
  }
}

function normalizeRound(data: any): GameRoundData | null {
  if (!data) return null

  const source = data.round ?? data
  const roundId = source.round_id ?? source.id

  if (!roundId || !source.music_url) return null

  return {
    round_id: roundId,
    round_number: source.round_number,
    music_url: source.music_url,
    title: source.title ?? null,
    artist: source.artist ?? null,
    owner_user_id: source.owner_user_id ?? null,
    status: source.status,
    playback_status: source.playback_status ?? 'idle',
    playback_position_seconds: source.playback_position_seconds ?? 0,
    playback_started_at: source.playback_started_at ?? null,
    playback_updated_at: source.playback_updated_at ?? null,
    playback_duration_seconds: source.playback_duration_seconds ?? 30,
  }
}

export default function GameRound({
  gameId,
  isOrganizer,
  onLeave,
  onGameCompleted,
}: GameRoundProps) {
  const [round, setRound] = useState<GameRoundData | null>(null)
  const [loading, setLoading] = useState(true)
  const [leaving, setLeaving] = useState(false)
  const [error, setError] = useState('')
  const [actionLoading, setActionLoading] = useState(false)

  const [soundEnabled, setSoundEnabled] = useState(false)
  const [playerReady, setPlayerReady] = useState(false)

  const [players, setPlayers] = useState<RoundPlayer[]>([])
  const [isOwner, setIsOwner] = useState(false)
  const [selectedPlayer, setSelectedPlayer] = useState('')
  const [hasVoted, setHasVoted] = useState(false)
  const [voteLoading, setVoteLoading] = useState(false)

  const [voteCount, setVoteCount] = useState(0)
  const [totalVotes, setTotalVotes] = useState(0)
  const [allVotesReceived, setAllVotesReceived] = useState(false)

  const [revealedOwner, setRevealedOwner] = useState<string | null>(null)
  const [myRoundResult, setMyRoundResult] = useState<MyRoundResult | null>(null)
  const [revealComment, setRevealComment] = useState('')
  const previousRevealCommentRef = useRef<string | null>(null)

  const playerRef = useRef<YouTubePlayer | null>(null)
  const playerMountRef = useRef<HTMLDivElement | null>(null)
  const playerReadyRef = useRef(false)

  const broadcastChannelRef = useRef<
    ReturnType<typeof supabase.channel> | null
  >(null)

  const loadRound = useCallback(async () => {
    try {
      setError('')

      const data = isOrganizer
        ? await getCurrentRoundForOrganizer(gameId)
        : await getCurrentRound(gameId)

      setRound(normalizeRound(data))
    } catch (err) {
      console.error('Erreur chargement manche :', err)

      setError(
        err instanceof Error
          ? err.message
          : 'Impossible de récupérer la manche.'
      )
    } finally {
      setLoading(false)
    }
  }, [gameId, isOrganizer])

  // Chargement de la manche et synchronisation temps réel.
  useEffect(() => {
    void loadRound()

    let channel = supabase.channel(`round:${gameId}`, {
      config: { private: true },
    })

    channel = channel.on(
      'broadcast',
      { event: 'round_updated' },
      () => {
        void loadRound()
      }
    )

    if (isOrganizer) {
      channel = channel.on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'game_rounds',
          filter: `game_id=eq.${gameId}`,
        },
        () => {
          void loadRound()

          void channel.send({
            type: 'broadcast',
            event: 'round_updated',
            payload: {},
          })
        }
      )
    }

    channel = channel.subscribe((status) => {
      if (status === 'SUBSCRIBED') {
        broadcastChannelRef.current = channel
        void loadRound()
      }

      if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
        console.error('Erreur Broadcast :', status)
      }
    })

    return () => {
      if (broadcastChannelRef.current === channel) {
        broadcastChannelRef.current = null
      }

      void supabase.removeChannel(channel)
    }
  }, [gameId, isOrganizer, loadRound])

  // Synchronisation de la lecture uniquement par l'organisateur.
  useEffect(() => {
    if (
      !isOrganizer ||
      !round ||
      round.playback_status !== 'playing'
    ) {
      return
    }

    const interval = window.setInterval(async () => {
      try {
        await syncRoundPlayback(gameId)
        await loadRound()
      } catch (err) {
        console.error('Erreur synchronisation lecture :', err)
      }
    }, 1000)

    return () => window.clearInterval(interval)
  }, [
    gameId,
    isOrganizer,
    round?.round_id,
    round?.playback_status,
    loadRound,
  ])

  // Charger les participants et les informations privées du joueur.
  useEffect(() => {
    if (!round) return

    const currentRound = round
    let cancelled = false

    async function loadVotingInformation() {
      try {
        const participantList = await getRoundPlayers(gameId)
        if (cancelled) return

        setPlayers(participantList)

        if (!isOrganizer) {
          if (
            currentRound.status === 'playing' ||
            currentRound.status === 'voting'
          ) {
            const owner = await getMyRoundSecret(currentRound.round_id)
            if (cancelled) return

            setIsOwner(owner)

            if (!owner) {
              const vote = await getMyRoundVote(currentRound.round_id)
              if (cancelled) return

              setHasVoted(vote.has_voted)
              setSelectedPlayer(vote.voted_user_id ?? '')
            } else {
              setHasVoted(false)
              setSelectedPlayer('')
            }
          }
        }

        // Les informations de révélation sont chargées après le reveal.
        if (currentRound.status === 'reveal') {
          const reveal = await getRoundReveal(currentRound.round_id)
          if (cancelled) return
          setRevealedOwner(reveal.owner_nickname)

          if (!isOrganizer) {
            const personalResult = await getMyRoundResult(currentRound.round_id)
            if (cancelled) return
            setMyRoundResult(personalResult)

            let variant: RevealVariant | null = null
            if (personalResult.is_owner) {
              variant = null
            } else if (personalResult.is_correct && personalResult.response_rank === 1) {
              variant = 'fastest'
            } else if (personalResult.is_correct) {
              variant = 'correct'
            } else if (personalResult.is_first_wrong) {
              variant = 'first-wrong'
            } else if (personalResult.has_voted) {
              variant = 'wrong'
            }

            if (variant) {
              const comment = pickRevealComment(variant, previousRevealCommentRef.current)
              previousRevealCommentRef.current = comment
              setRevealComment(comment)
            } else {
              setRevealComment('')
            }
          }
        }
      } catch (err) {
        console.error('Erreur informations de vote :', err)
      }
    }

    void loadVotingInformation()

    return () => {
      cancelled = true
    }
  }, [gameId, round?.round_id, round?.status, isOrganizer])

  // Actualiser le compteur côté organisateur.
  useEffect(() => {
    if (!isOrganizer || !round || round.status !== 'voting') return

    const currentRound = round
    let cancelled = false

    const refreshVotes = async () => {
      try {
        const result = await getRoundVoteStatus(currentRound.round_id)
        if (cancelled) return

        setVoteCount(result.received_votes)
        setTotalVotes(result.total_votes)
        setAllVotesReceived(result.all_votes_received)
      } catch (err) {
        console.error('Erreur compteur votes :', err)
      }
    }

    void refreshVotes()
    const interval = window.setInterval(refreshVotes, 2000)

    return () => {
      cancelled = true
      window.clearInterval(interval)
    }
  }, [isOrganizer, round?.round_id, round?.status])

  // Réinitialiser le lecteur et les états à chaque nouvelle manche.
  useEffect(() => {
    setSoundEnabled(false)
    setPlayerReady(false)
    playerReadyRef.current = false
    setIsOwner(false)
    setSelectedPlayer('')
    setHasVoted(false)
    setVoteCount(0)
    setTotalVotes(0)
    setAllVotesReceived(false)
    setRevealedOwner(null)
    setMyRoundResult(null)
    setRevealComment('')

    if (playerRef.current) {
      playerRef.current.destroy()
      playerRef.current = null
    }
  }, [round?.round_id])

  // Création du lecteur YouTube : organisateur uniquement.
  useEffect(() => {
    const currentRound = round

    if (
      !isOrganizer ||
      !soundEnabled ||
      !currentRound ||
      !playerMountRef.current
    ) {
      return
    }

    const provider = getMusicProvider(currentRound.music_url)
    if (provider.type !== 'youtube') return

    let cancelled = false
    const videoId = provider.videoId

    async function createPlayer() {
      try {
        await loadYouTubeApi()

        if (
          cancelled ||
          !playerMountRef.current ||
          !window.YT
        ) {
          return
        }

        if (playerRef.current) {
          playerRef.current.destroy()
          playerRef.current = null
        }

        playerRef.current = new window.YT.Player(
          playerMountRef.current,
          {
            width: '100%',
            height: '100%',
            videoId,
            playerVars: {
              autoplay: 0,
              controls: 1,
              disablekb: 1,
              fs: 0,
              playsinline: 1,
              rel: 0,
              start: 0,
            },
            events: {
              onReady: (event) => {
                if (cancelled) return

                playerRef.current = event.target
                playerReadyRef.current = true
                setPlayerReady(true)
              },
              onError: (event) => {
                console.error('Erreur YouTube :', event.data)

                setError(
                  'YouTube ne peut pas lire cette vidéo. Vérifie que la vidéo est disponible et intégrable.'
                )
              },
            },
          }
        )
      } catch (err) {
        console.error('Erreur création lecteur :', err)

        setError(
          err instanceof Error
            ? err.message
            : 'Impossible de créer le lecteur YouTube.'
        )
      }
    }

    void createPlayer()

    return () => {
      cancelled = true
    }
  }, [soundEnabled, round?.round_id, isOrganizer])

  // Appliquer les commandes de lecture reçues.
  useEffect(() => {
    if (!isOrganizer) return

    const currentRound = round
    const player = playerRef.current

    if (!player || !playerReady || !currentRound) return

    const playbackStatus = currentRound.playback_status ?? 'idle'
    try {
      // Pendant la lecture, YouTube est la référence :
      // les positions périodiques de Supabase ne doivent jamais
      // forcer un seekTo(), sinon la vidéo peut reculer.
      if (playbackStatus === 'playing') {
        if (
          player.getPlayerState() !==
          window.YT?.PlayerState.PLAYING
        ) {
          player.playVideo()
        }
      } else if (playbackStatus === 'paused') {
        player.pauseVideo()
      } else if (
        playbackStatus === 'ended' ||
        playbackStatus === 'idle'
      ) {
        player.pauseVideo()
        player.seekTo(0, true)
      }
    } catch (err) {
      console.error('Erreur application état YouTube :', err)
    }
  }, [
    isOrganizer,
    round?.round_id,
    round?.playback_status,
    round?.playback_position_seconds,
    round?.playback_started_at,
    round?.playback_updated_at,
    playerReady,
  ])

  async function broadcastRoundUpdate() {
    const channel = broadcastChannelRef.current
    if (!channel) return

    const result = await channel.send({
      type: 'broadcast',
      event: 'round_updated',
      payload: {},
    })

    if (result !== 'ok') {
      console.error('Échec diffusion Broadcast :', result)
    }
  }

  async function handlePlayback(action: PlaybackAction) {
    if (!isOrganizer || actionLoading) return

    try {
      setActionLoading(true)
      setError('')

      await setRoundPlayback(gameId, action)

      // Les commandes explicites pilotent directement le lecteur local.
      // La synchronisation Supabase ne repositionne plus la vidéo en continu.
      const player = playerRef.current
      if (player && playerReadyRef.current) {
        if (action === 'play' || action === 'replay') {
          player.seekTo(0, true)
          player.playVideo()
        } else if (action === 'pause') {
          player.pauseVideo()
        } else if (action === 'resume') {
          player.playVideo()
        } else if (action === 'stop') {
          player.pauseVideo()
          player.seekTo(0, true)
        }
      }

      await loadRound()
      await broadcastRoundUpdate()
    } catch (err) {
      console.error('Erreur commande lecteur :', err)

      setError(
        err instanceof Error
          ? err.message
          : 'Impossible de modifier la lecture.'
      )
    } finally {
      setActionLoading(false)
    }
  }

  async function handleOpenVoting() {
    if (!isOrganizer || !round || actionLoading) return

    const currentRound = round

    try {
      setActionLoading(true)
      setError('')

      await openRoundVoting(currentRound.round_id)
      await loadRound()
      await broadcastRoundUpdate()
    } catch (err) {
      console.error('Erreur ouverture votes :', err)

      setError(
        err instanceof Error
          ? err.message
          : 'Impossible d’ouvrir les votes.'
      )
    } finally {
      setActionLoading(false)
    }
  }

  async function handleSubmitVote() {
    if (!round || !selectedPlayer || voteLoading || hasVoted) return

    const currentRound = round

    try {
      setVoteLoading(true)
      setError('')

      await submitRoundVote(currentRound.round_id, selectedPlayer)
      setHasVoted(true)

      // Ne pas envoyer de Broadcast ici :
      // seuls les organisateurs ont le droit de publier sur ce canal.
    } catch (err) {
      console.error('Erreur vote :', err)

      setError(
        err instanceof Error
          ? err.message
          : 'Impossible d’enregistrer ton vote.'
      )
    } finally {
      setVoteLoading(false)
    }
  }

  async function handleReveal() {
    if (!isOrganizer || !round || actionLoading || !allVotesReceived) {
      return
    }

    const currentRound = round

    try {
      setActionLoading(true)
      setError('')

      const result = await revealRoundResults(currentRound.round_id)
      setRevealedOwner(result.owner_nickname)

      await loadRound()
      await broadcastRoundUpdate()
    } catch (err) {
      console.error('Erreur révélation :', err)

      setError(
        err instanceof Error
          ? err.message
          : 'Impossible de révéler le résultat.'
      )
    } finally {
      setActionLoading(false)
    }
  }

  async function handleNextRound() {
    if (!isOrganizer || !isRevealed || actionLoading) return

    const confirmed = window.confirm(
      'Lancer la prochaine manche ? Tous les participants verront la nouvelle musique.'
    )

    if (!confirmed) return

    try {
      setActionLoading(true)
      setError('')

      const result = await startNextRound(gameId)

      if (!result?.success) {
        throw new Error(
          result?.message || 'Impossible de lancer la prochaine manche.'
        )
      }

      if (result.completed) {
        onGameCompleted?.()
        return
      }

      setRevealedOwner(null)
      await loadRound()
      await broadcastRoundUpdate()
    } catch (err) {
      console.error('Erreur lancement manche suivante :', err)

      setError(
        err instanceof Error
          ? err.message
          : 'Impossible de lancer la prochaine manche.'
      )
    } finally {
      setActionLoading(false)
    }
  }

  async function handleLeave() {
    const confirmed = window.confirm(
      'Veux-tu vraiment quitter cette partie ?'
    )

    if (!confirmed) return

    try {
      setLeaving(true)
      setError('')

      await leaveGame(gameId)
      onLeave()
    } catch (err) {
      console.error('Erreur lors du départ :', err)

      setError(
        err instanceof Error
          ? err.message
          : 'Impossible de quitter la partie.'
      )

      setLeaving(false)
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-[400px] flex-col items-center justify-center gap-4 text-white">
        <LoaderCircle size={36} className="animate-spin text-amber-400" />
        <p className="text-sm text-white/50">
          Chargement de la manche...
        </p>
      </div>
    )
  }

  if (error && !round) {
    return (
      <div className="mx-auto max-w-3xl rounded-3xl border border-red-500/20 bg-red-500/5 p-8 text-center text-white">
        <p className="text-red-300">{error}</p>

        <button
          type="button"
          onClick={loadRound}
          className="mt-5 inline-flex items-center gap-2 rounded-xl bg-white/10 px-4 py-3 text-sm font-semibold hover:bg-white/15"
        >
          <RefreshCw size={16} />
          Réessayer
        </button>

        <button
          type="button"
          onClick={handleLeave}
          disabled={leaving}
          className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-3 font-semibold text-red-400"
        >
          <LogOut size={17} />
          Quitter la partie
        </button>
      </div>
    )
  }

  if (!round) {
    return (
      <main className="mx-auto max-w-3xl space-y-5 text-white">
        <section className="rounded-3xl border border-white/10 bg-[#171717] p-8 text-center">
          <Headphones
            size={44}
            className="mx-auto mb-5 text-amber-400"
          />

          <h2 className="text-2xl font-black">
            En attente de la prochaine manche
          </h2>

          <p className="mt-3 text-sm text-white/50">
            L'organisateur va bientôt lancer la musique.
          </p>
        </section>

        <button
          type="button"
          onClick={handleLeave}
          disabled={leaving}
          className="flex w-full items-center justify-center gap-2 rounded-2xl border border-red-500/20 bg-red-500/5 px-5 py-4 font-semibold text-red-400"
        >
          {leaving ? (
            <LoaderCircle size={19} className="animate-spin" />
          ) : (
            <LogOut size={19} />
          )}
          Quitter la partie
        </button>
      </main>
    )
  }

  const provider = getMusicProvider(round.music_url)
  const playbackStatus = round.playback_status ?? 'idle'

  const isPlaying = playbackStatus === 'playing'
  const isPaused = playbackStatus === 'paused'
  const isEnded = playbackStatus === 'ended'
  const isVoting = round.status === 'voting'
  const isRevealed =
    round.status === 'reveal' || round.status === 'completed'

  return (
    <main className="mx-auto w-full max-w-4xl space-y-6 pb-10 text-white">
      {/* EN-TÊTE */}
      <header className="relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-[#20201d] via-[#151515] to-[#251515] p-7 text-center sm:p-10">
        <div className="pointer-events-none absolute -right-10 -top-10 h-48 w-48 rounded-full bg-amber-500/10 blur-3xl" />

        <div className="relative">
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-amber-400/20 bg-amber-400/10 px-4 py-2 text-xs font-bold uppercase tracking-wider text-amber-400">
            <Music2 size={15} />
            Secret Santa Music
          </div>

          <p className="text-sm font-semibold uppercase tracking-[0.25em] text-white/40">
            Manche
          </p>

          <h1 className="mt-2 text-7xl font-black text-amber-400 sm:text-8xl">
            {round.round_number.toString().padStart(2, '0')}
          </h1>

          <p className="mt-4 text-sm text-white/50">
            Écoute attentivement et devine qui a choisi cette musique.
          </p>
        </div>
      </header>

      {/* TITRE ET ARTISTE */}
      {(round.title || round.artist) && (
        <section className="rounded-2xl border border-amber-400/20 bg-amber-400/5 p-5">
          <p className="text-xs font-bold uppercase tracking-wider text-amber-400">
            Musique de la manche
          </p>

          {round.title && (
            <h2 className="mt-2 text-lg font-bold">
              {round.title}
            </h2>
          )}

          {round.artist && (
            <p className="mt-1 text-sm text-white/50">
              {round.artist}
            </p>
          )}
        </section>
      )}

      {/* LECTEUR YOUTUBE : ORGANISATEUR UNIQUEMENT */}
      {isOrganizer ? (
        provider.type === 'youtube' ? (
          <section className="overflow-hidden rounded-3xl border border-white/10 bg-[#171717]">
            <div className="border-b border-white/5 p-5 sm:p-6">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-amber-400/10">
                    <Disc3
                      size={25}
                      className="text-amber-400"
                    />
                  </div>

                  <div>
                    <h2 className="font-bold">
                      Lecteur musical
                    </h2>

                    <p className="text-xs text-white/40">
                      YouTube · Lecture contrôlée par l'organisateur
                    </p>
                  </div>
                </div>

                <Music2
                  size={25}
                  className="text-red-400"
                />
              </div>
            </div>

            <div className="space-y-5 p-5 sm:p-6">
              {!soundEnabled && (
                <div className="flex min-h-[220px] flex-col items-center justify-center rounded-2xl border border-white/5 bg-black/30 p-6 text-center">
                  <Headphones
                    size={42}
                    className="mb-5 text-amber-400"
                  />

                  <h3 className="text-xl font-bold">
                    Activer le lecteur
                  </h3>

                  <p className="mt-2 max-w-sm text-sm text-white/45">
                    Active le lecteur pour diffuser la musique aux participants.
                  </p>

                  <button
                    type="button"
                    onClick={() => {
                      setError('')
                      setSoundEnabled(true)
                    }}
                    className="mt-6 flex items-center gap-3 rounded-2xl bg-gradient-to-r from-amber-500 to-yellow-500 px-8 py-4 font-bold text-black transition hover:brightness-110"
                  >
                    <Play size={21} fill="currentColor" />
                    Activer le lecteur
                  </button>
                </div>
              )}

              {soundEnabled && (
                <div className="overflow-hidden rounded-2xl bg-black">
                  <div
                    ref={playerMountRef}
                    className="aspect-video w-full"
                  />
                </div>
              )}

              {soundEnabled && !playerReady && (
                <p className="text-center text-xs text-white/40">
                  <LoaderCircle
                    size={14}
                    className="mr-2 inline animate-spin"
                  />
                  Préparation du lecteur YouTube...
                </p>
              )}
            </div>
          </section>
        ) : (
          <section className="rounded-3xl border border-amber-400/20 bg-amber-400/5 p-6 text-center">
            <Music2
              size={38}
              className="mx-auto mb-4 text-amber-400"
            />

            <h3 className="font-bold">
              Source musicale non prise en charge
            </h3>

            <p className="mt-2 text-sm text-white/50">
              Cette manche nécessite un lien YouTube valide.
            </p>

            <a
              href={provider.externalUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-5 inline-flex items-center gap-2 rounded-xl bg-white/10 px-5 py-3 text-sm font-semibold hover:bg-white/15"
            >
              <ExternalLink size={16} />
              Ouvrir la source
            </a>
          </section>
        )
      ) : (
        <section className="rounded-3xl border border-white/10 bg-[#171717] p-6 text-center">
          <Headphones
            size={38}
            className="mx-auto mb-4 text-amber-400"
          />

          <h2 className="font-bold">
            Écoute collective
          </h2>

          <p className="mt-2 text-sm text-white/50">
            La musique est diffusée par l'organisateur. Écoute-la avec les autres participants et devine qui l'a choisie.
          </p>
        </section>
      )}

      {/* ÉTAT DE LECTURE */}
      <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
        <div className="flex items-center justify-center gap-2">
          <Music2
            size={17}
            className={isPlaying ? 'text-emerald-400' : 'text-amber-400'}
          />

          <span className="text-sm font-semibold text-white/70">
            {isPlaying
              ? 'Lecture en cours'
              : isPaused
                ? 'Lecture en pause'
                : isEnded
                  ? 'Lecture arrêtée'
                  : 'En attente de lecture'}
          </span>
        </div>
      </section>

      {/* COMMANDES ORGANISATEUR */}
      {isOrganizer && (
        <section className="rounded-3xl border border-amber-400/20 bg-[#171717] p-5 sm:p-6">
          <div className="mb-5">
            <h2 className="text-lg font-bold">
              Commandes organisateur
            </h2>

            <p className="mt-1 text-sm text-white/45">
              Les commandes sont synchronisées avec les participants.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <button
              type="button"
              disabled={actionLoading || isPlaying || isVoting || isRevealed}
              onClick={() => handlePlayback('play')}
              className="flex items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-3 font-bold text-black disabled:opacity-40"
            >
              <Play size={17} />
              Play
            </button>

            <button
              type="button"
              disabled={actionLoading || !isPlaying}
              onClick={() => handlePlayback('pause')}
              className="flex items-center justify-center gap-2 rounded-xl bg-white/10 px-4 py-3 font-bold disabled:opacity-40"
            >
              <Pause size={17} />
              Pause
            </button>

            <button
              type="button"
              disabled={actionLoading || !isPaused}
              onClick={() => handlePlayback('resume')}
              className="flex items-center justify-center gap-2 rounded-xl bg-white/10 px-4 py-3 font-bold disabled:opacity-40"
            >
              <Play size={17} />
              Reprendre
            </button>

            <button
              type="button"
              disabled={actionLoading || playbackStatus === 'idle' || isVoting || isRevealed}
              onClick={() => handlePlayback('replay')}
              className="flex items-center justify-center gap-2 rounded-xl bg-amber-400 px-4 py-3 font-bold text-black disabled:opacity-40"
            >
              <RefreshCw size={17} />
              Réécouter
            </button>
          </div>

          <button
            type="button"
            disabled={
              actionLoading ||
              playbackStatus === 'idle' ||
              isVoting ||
              isRevealed
            }
            onClick={() => handlePlayback('stop')}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-3 font-bold text-red-400 disabled:opacity-40"
          >
            <Square size={16} />
            Stop
          </button>

          {actionLoading && (
            <p className="mt-3 flex items-center justify-center gap-2 text-xs text-white/40">
              <LoaderCircle
                size={14}
                className="animate-spin"
              />
              Mise à jour...
            </p>
          )}
        </section>
      )}

      {/* ORGANISATEUR : OUVERTURE DES VOTES */}
      {isOrganizer && round.status === 'playing' && (
        <section className="rounded-3xl border border-amber-400/20 bg-[#171717] p-6">
          <div className="flex items-center gap-3">
            <Vote
              className="text-amber-400"
              size={25}
            />

            <div>
              <h2 className="font-bold">
                Phase de vote
              </h2>

              <p className="text-sm text-white/50">
                Lance les votes lorsque l'écoute est terminée.
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={actionLoading}
            onClick={handleOpenVoting}
            className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-amber-400 px-5 py-4 font-bold text-black transition hover:bg-amber-300 disabled:opacity-50"
          >
            <Vote size={19} />
            Ouvrir les votes
          </button>
        </section>
      )}

      {/* ORGANISATEUR : COMPTEUR DES VOTES */}
      {isOrganizer && isVoting && (
        <section className="rounded-3xl border border-amber-400/20 bg-[#171717] p-6">
          <div className="flex items-center gap-3">
            <Users
              className="text-amber-400"
              size={25}
            />

            <div>
              <h2 className="font-bold">
                Votes des participants
              </h2>

              <p className="text-sm text-white/50">
                Les réponses individuelles restent secrètes.
              </p>
            </div>
          </div>

          <div className="mt-5 text-center">
            <p className="text-4xl font-black text-amber-400">
              {voteCount} / {totalVotes}
            </p>

            <p className="mt-1 text-xs text-white/40">
              votes reçus
            </p>
          </div>

          <div className="mt-4 h-2 overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-amber-400 transition-all"
              style={{
                width: `${
                  totalVotes > 0
                    ? (voteCount / totalVotes) * 100
                    : 100
                }%`,
              }}
            />
          </div>

          <button
            type="button"
            disabled={!allVotesReceived || actionLoading}
            onClick={handleReveal}
            className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-amber-400 px-5 py-4 font-bold text-black disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Crown size={19} />
            {actionLoading
              ? 'Révélation...'
              : 'Révéler le propriétaire'}
          </button>

          {!allVotesReceived && (
            <p className="mt-3 text-center text-xs text-white/40">
              En attente des votes des participants...
            </p>
          )}
        </section>
      )}

      {/* JOUEUR : MESSAGE SECRET DU PROPRIÉTAIRE */}
      {!isOrganizer && !isRevealed && isOwner && (
        <section className="rounded-3xl border border-amber-400/30 bg-amber-400/10 p-6">
          <div className="flex items-center gap-3">
            <LockKeyhole
              className="text-amber-400"
              size={25}
            />

            <h2 className="font-bold text-amber-300">
              Petit secret...
            </h2>
          </div>

          <p className="mt-4 leading-7 text-white/80">
            C'est toi qui as choisi cette musique ! Garde le secret,
            fais comme si tu la découvrais avec les autres et ne vote pas
            pour cette manche. 🤫
          </p>
        </section>
      )}

      {/* JOUEUR : INTERFACE DE VOTE */}
      {!isOrganizer && isVoting && !isOwner && !hasVoted && (
        <section className="rounded-3xl border border-amber-400/20 bg-[#171717] p-6">
          <div className="flex items-center gap-3">
            <Vote
              className="text-amber-400"
              size={25}
            />

            <div>
              <h2 className="font-bold">
                À toi de deviner !
              </h2>

              <p className="text-sm text-white/50">
                Qui a choisi cette musique ?
              </p>
            </div>
          </div>

          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            {players.map((player) => (
              <button
                key={player.user_id}
                type="button"
                onClick={() => setSelectedPlayer(player.user_id)}
                className={`flex items-center gap-3 rounded-xl border p-4 text-left transition ${
                  selectedPlayer === player.user_id
                    ? 'border-amber-400 bg-amber-400/10 text-amber-300'
                    : 'border-white/10 bg-white/[0.03] hover:border-white/30'
                }`}
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10">
                  <Users size={18} />
                </div>

                <span className="font-semibold">
                  {player.nickname}
                </span>

                {selectedPlayer === player.user_id && (
                  <CheckCircle2
                    size={19}
                    className="ml-auto"
                  />
                )}
              </button>
            ))}
          </div>

          <button
            type="button"
            disabled={!selectedPlayer || voteLoading}
            onClick={handleSubmitVote}
            className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-amber-400 px-5 py-4 font-bold text-black disabled:opacity-40"
          >
            {voteLoading ? (
              <LoaderCircle
                size={19}
                className="animate-spin"
              />
            ) : (
              <CheckCircle2 size={19} />
            )}

            Valider mon vote
          </button>
        </section>
      )}

      {/* JOUEUR : VOTE ENREGISTRÉ */}
      {!isOrganizer && isVoting && !isOwner && hasVoted && (
        <section className="rounded-3xl border border-emerald-400/20 bg-emerald-400/5 p-6 text-center">
          <CheckCircle2
            size={35}
            className="mx-auto mb-3 text-emerald-400"
          />

          <h2 className="font-bold text-emerald-300">
            Ton vote est enregistré !
          </h2>

          <p className="mt-2 text-sm text-white/50">
            Ta réponse reste secrète. Attends la révélation.
          </p>
        </section>
      )}

      {/* RÉVÉLATION ET RÉSULTAT PERSONNEL */}
      {isRevealed && (
        <section className="space-y-5">
          <div className="rounded-3xl border border-white/10 bg-[#151515] p-7 text-center shadow-2xl">
            <Crown size={42} className="mx-auto mb-4 text-amber-400" />
            <p className="text-xs font-bold uppercase tracking-[0.25em] text-amber-400">
              La révélation
            </p>
            <h2 className="mt-3 text-3xl font-black text-white">
              {revealedOwner ?? 'Chargement...'}
            </h2>
            <p className="mt-3 text-sm text-white/60">
              C’est cette personne qui a choisi la musique !
            </p>
          </div>

          {!isOrganizer && myRoundResult && (
            <div className={`relative overflow-hidden rounded-3xl border p-7 text-center shadow-2xl ${
              myRoundResult.is_owner
                ? 'border-amber-400/40 bg-gradient-to-br from-amber-400/15 to-[#151515]'
                : myRoundResult.is_correct && myRoundResult.response_rank === 1
                  ? 'border-amber-300/50 bg-gradient-to-br from-yellow-500/15 to-[#151515]'
                  : myRoundResult.is_correct
                    ? 'border-emerald-400/40 bg-gradient-to-br from-emerald-500/15 to-[#151515]'
                    : myRoundResult.is_first_wrong
                      ? 'border-violet-400/40 bg-gradient-to-br from-violet-500/15 to-[#151515]'
                      : 'border-red-400/40 bg-gradient-to-br from-red-500/15 to-[#151515]'
            }`}>
              <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-white/5 blur-3xl" />

              {myRoundResult.is_owner ? (
                <>
                  <LockKeyhole size={42} className="mx-auto mb-4 text-amber-300" />
                  <p className="text-xs font-black uppercase tracking-[0.22em] text-amber-300">
                    Ton petit secret
                  </p>
                  <h3 className="mt-3 text-2xl font-black text-white">
                    C’était ta musique !
                  </h3>
                  <p className="mt-3 text-sm text-white/65">
                    Tu n’avais pas à voter sur cette manche. Garde ton sourire mystérieux ! 🤫
                  </p>
                  <p className="mt-5 text-3xl font-black text-amber-300">+0 point</p>
                </>
              ) : !myRoundResult.has_voted ? (
                <>
                  <ShieldCheck size={42} className="mx-auto mb-4 text-white/60" />
                  <h3 className="text-2xl font-black text-white">Aucun vote enregistré</h3>
                  <p className="mt-3 text-sm text-white/60">Tu n’as pas participé au vote de cette manche.</p>
                  <p className="mt-5 text-3xl font-black text-white">+0 point</p>
                </>
              ) : (
                <>
                  <div className="mb-4 flex justify-center">
                    {myRoundResult.is_correct ? (
                      <CheckCircle2 size={46} className={myRoundResult.response_rank === 1 ? 'text-amber-300' : 'text-emerald-300'} />
                    ) : myRoundResult.is_first_wrong ? (
                      <Crown size={46} className="text-violet-300" />
                    ) : (
                      <ShieldCheck size={46} className="text-red-300" />
                    )}
                  </div>

                  <p className={`text-xs font-black uppercase tracking-[0.22em] ${
                    myRoundResult.is_correct ? 'text-emerald-300' : myRoundResult.is_first_wrong ? 'text-violet-300' : 'text-red-300'
                  }`}>
                    {myRoundResult.is_correct
                      ? myRoundResult.response_rank === 1 ? 'Le plus rapide' : 'Bonne réponse'
                      : myRoundResult.is_first_wrong ? 'Le champion de l’erreur' : 'Mauvaise réponse'}
                  </p>

                  <h3 className="mt-3 text-3xl font-black text-white">
                    {myRoundResult.is_correct
                      ? myRoundResult.response_rank === 1 ? 'INCROYABLE !' : 'BRAVO !'
                      : myRoundResult.is_first_wrong ? 'FÉLICITATIONS !' : 'DOMMAGE !'}
                  </h3>

                  <p className="mx-auto mt-3 max-w-xl text-sm leading-6 text-white/70">
                    {revealComment || (myRoundResult.is_correct ? 'Tu as trouvé le propriétaire !' : 'Tu n’as pas trouvé le bon propriétaire.')}
                  </p>

                  <p className={`mt-6 text-4xl font-black tabular-nums ${
                    myRoundResult.is_correct ? 'text-emerald-300' : myRoundResult.is_first_wrong ? 'text-violet-300' : 'text-red-300'
                  }`}>
                    +{myRoundResult.points_awarded} points
                  </p>

                  <div className="mt-5 rounded-2xl border border-white/10 bg-black/20 px-4 py-3">
                    <p className="text-xs uppercase tracking-wider text-white/40">Ton total de points</p>
                    <p className="mt-1 text-2xl font-black text-white tabular-nums">{myRoundResult.total_points} pts</p>
                  </div>
                </>
              )}
            </div>
          )}

          {isOrganizer && (
            <button
              type="button"
              onClick={handleNextRound}
              disabled={actionLoading}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-500 px-5 py-4 font-bold text-black transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {actionLoading ? (
                <LoaderCircle size={19} className="animate-spin" />
              ) : (
                <Play size={19} />
              )}
              {actionLoading ? 'Lancement...' : 'Lancer la manche suivante'}
            </button>
          )}

          {!isOrganizer && !myRoundResult && (
            <div className="rounded-2xl border border-white/10 bg-[#151515] p-5 text-center text-sm text-white/50">
              <LoaderCircle size={18} className="mr-2 inline animate-spin" />
              Chargement de ton résultat...
            </div>
          )}
        </section>
      )}

      {/* RÉPONSE SECRÈTE */}
      {!isRevealed && !isOwner && (
        <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
          <div className="flex items-start gap-3">
            <ShieldCheck
              size={22}
              className="mt-0.5 shrink-0 text-emerald-400"
            />

            <div>
              <h3 className="font-bold">
                Réponse secrète
              </h3>

              <p className="mt-1 text-sm leading-6 text-white/45">
                Le titre et l'artiste sont visibles. Le propriétaire
                restera secret jusqu'à la révélation.
              </p>
            </div>
          </div>
        </section>
      )}

      {/* ERREURS */}
      {error && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">
          {error}
        </div>
      )}

      {/* QUITTER */}
      <button
        type="button"
        onClick={handleLeave}
        disabled={leaving}
        className="flex w-full items-center justify-center gap-2 rounded-2xl border border-red-500/25 bg-red-500/5 px-5 py-4 font-bold text-red-400 transition hover:bg-red-500/15 disabled:opacity-50"
      >
        {leaving ? (
          <LoaderCircle
            size={19}
            className="animate-spin"
          />
        ) : (
          <LogOut size={19} />
        )}

        {leaving
          ? 'Départ en cours...'
          : 'Quitter la partie'}
      </button>

      <p className="text-center text-xs text-white/30">
        {isRevealed
          ? 'Manche révélée'
          : isVoting
            ? 'Phase de vote'
            : isPlaying
              ? 'Lecture en cours'
              : isPaused
                ? 'Lecture en pause'
                : 'En attente de lecture'}
      </p>
    </main>
  )
}