
import { useCallback, useEffect, useRef, useState } from 'react'
import {
  Copy,
  Check,
  Users,
  Headphones,
  Sparkles,
  LogOut,
  CircleCheck,
  Clock,
  UserCog,
  Crown,
  Play,
  Music,
  RefreshCw,
  ShieldCheck,
  LoaderCircle,
  Music2,
  Shuffle,
  Trophy,
  X,
} from 'lucide-react'

import { supabase } from '../../services/supabase/client'
import {
  leaveGame,
  setMyReady,
  appointSecondOrganizer,
  startGame,
  closeSubmissions,
  prepareGameRounds,
  getMyActiveGame,
  startNextRound,
} from '../../services/supabase/gameService'

import MusicSubmission from './MusicSubmission'
import GameRound from './GameRound'

type Game = {
  game_id: string
  invite_code: string
  nickname: string
  role: 'organizer' | 'player'
  avatar_id?: string
  status?: string
}

type Member = {
  id: string
  user_id: string
  nickname: string
  role: 'organizer' | 'player'
  joined_at: string
  avatar_id: string
  is_ready: boolean
  total_points: number
}

type SubmissionProgress = {
  member_id: string
  nickname: string
  submission_count: number
  last_activity: string | null
  added_count: number
  modified_count: number
}

type LobbyProps = {
  game: Game
  onLeave: () => void
}

type GameAward = {
  id: string
  distinction_id: string
  winner_user_id: string
  points_awarded: number
  name: string
  description: string
  category: 'positive' | 'humorous'
}

const AVATAR_NAMES: Record<string, string> = {
  'pere-noel': 'Père Noël',
  renne: 'Renne',
  'bonhomme-de-neige': 'Bonhomme de neige',
  lutin: 'Lutin',
  'ours-polaire': 'Ours polaire',
  pingouin: 'Pingouin',
  'bonhomme-en-pain-depices': 'Pain d’épices',
  husky: 'Husky',
  renard: 'Renard',
  hibou: 'Hibou',
  ecureuil: 'Écureuil',
  elan: 'Élan',
}

function formatDate(value: string | null) {
  if (!value) return 'Aucune activité'

  return new Intl.DateTimeFormat('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).format(new Date(value))
}

export default function Lobby({ game, onLeave }: LobbyProps) {
  const [members, setMembers] = useState<Member[]>([])
  const [gameStatus, setGameStatus] = useState(game.status || 'waiting')
  const [createdBy, setCreatedBy] = useState('')
  const [currentUserId, setCurrentUserId] = useState('')
  const [progress, setProgress] = useState<SubmissionProgress[]>([])
  const [roundCount, setRoundCount] = useState(0)

  const [copied, setCopied] = useState(false)
  const [loading, setLoading] = useState(true)
  const [actionLoading, setActionLoading] = useState(false)
  const [progressLoading, setProgressLoading] = useState(false)
  const [roundsLoading, setRoundsLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [realtimeConnected, setRealtimeConnected] = useState(false)
  const [showLeaderboard, setShowLeaderboard] = useState(false)
  const [finaleStage, setFinaleStage] = useState<'provisional' | 'awards' | 'final'>('provisional')
  const [awards, setAwards] = useState<GameAward[]>([])
  const [awardRevealIndex, setAwardRevealIndex] = useState(-1)
  const finaleChannelRef = useRef<ReturnType<typeof supabase.channel> | null>(null)

  const isOrganizer = game.role === 'organizer'

  const myMember = members.find(
    (member) => member.user_id === currentUserId
  )

  const isReady = myMember?.is_ready ?? false

  const players = members.filter(
    (member) => member.role === 'player'
  )

  const organizers = members.filter(
    (member) => member.role === 'organizer'
  )

  const readyCount = players.filter(
    (member) => member.is_ready
  ).length

  const isCreator = Boolean(
    createdBy && currentUserId && createdBy === currentUserId
  )

  const canAppointOrganizer =
    isOrganizer && isCreator && organizers.length < 2

  const completedPlayers = progress.filter(
    (member) => member.submission_count >= 1
  ).length

  const startedPlayers = progress.filter(
    (member) => member.submission_count > 0
  ).length

  const incompletePlayers = progress.filter(
    (member) => member.submission_count === 0
  ).length

  const totalSubmitted = progress.reduce(
    (total, member) => total + member.submission_count,
    0
  )

  const totalExpected = progress.length * 3

  const globalProgress = progress.length > 0
    ? Math.round((completedPlayers / progress.length) * 100)
    : 0

  const loadMembers = useCallback(async () => {
    const { data, error: membersError } = await supabase
      .from('game_members')
      .select(
        'id, user_id, nickname, role, joined_at, avatar_id, is_ready, total_points'
      )
      .eq('game_id', game.game_id)
      .order('joined_at', { ascending: true })

    if (membersError) throw membersError

    setMembers((data || []) as Member[])
  }, [game.game_id])

  const loadGame = useCallback(async () => {
    const { data, error: gameError } = await supabase
      .from('games')
      .select('status, created_by')
      .eq('id', game.game_id)
      .single()

    if (gameError) throw gameError

    setGameStatus(data.status)
    setCreatedBy(data.created_by)

    return data
  }, [game.game_id])

  const loadProgress = useCallback(async () => {
    if (!isOrganizer) return

    try {
      setProgressLoading(true)

      const { data, error: progressError } =
        await supabase.rpc('get_submission_progress', {
          p_game_id: game.game_id,
        })

      if (progressError) throw progressError

      setProgress(
        (data || []).map((item: SubmissionProgress) => ({
          ...item,
          submission_count: Number(item.submission_count),
          added_count: Number(item.added_count),
          modified_count: Number(item.modified_count),
        }))
      )
    } catch (err) {
      console.error('Erreur progression :', err)

      setError(
        err instanceof Error
          ? err.message
          : 'Impossible de récupérer les statistiques.'
      )
    } finally {
      setProgressLoading(false)
    }
  }, [game.game_id, isOrganizer])

  const loadRoundCount = useCallback(async () => {
    if (!isOrganizer) return

    try {
      setRoundsLoading(true)

      const { count, error: roundsError } = await supabase
        .from('game_rounds')
        .select('id', { count: 'exact', head: true })
        .eq('game_id', game.game_id)

      if (roundsError) throw roundsError

      setRoundCount(count || 0)
    } catch (err) {
      console.error('Erreur récupération des manches :', err)
    } finally {
      setRoundsLoading(false)
    }
  }, [game.game_id, isOrganizer])

  useEffect(() => {
    let active = true

    async function initialize() {
      try {
        setLoading(true)
        setError('')

        const { data: userData, error: userError } =
          await supabase.auth.getUser()

        if (userError) throw userError

        if (!userData.user) {
          throw new Error('Session joueur introuvable.')
        }

        if (active) {
          setCurrentUserId(userData.user.id)
        }

        await Promise.all([loadMembers(), loadGame()])
      } catch (err) {
        console.error('Erreur initialisation :', err)

        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : 'Impossible de charger la partie.'
          )
        }
      } finally {
        if (active) setLoading(false)
      }
    }

    initialize()

    return () => {
      active = false
    }
  }, [loadMembers, loadGame])

  useEffect(() => {
    let active = true
    let checking = false

    const checkGameStatus = async () => {
      if (checking || !active) return

      checking = true

      try {
        const currentGame = await getMyActiveGame()

        if (!active || !currentGame) return
        if (currentGame.game_id !== game.game_id) return

        if (currentGame.status) {
          setGameStatus(currentGame.status)
        }
      } catch (err) {
        console.error('Impossible de synchroniser la partie :', err)
      } finally {
        checking = false
      }
    }

    checkGameStatus()

    const interval = window.setInterval(checkGameStatus, 1500)

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        checkGameStatus()
      }
    }

    window.addEventListener('focus', checkGameStatus)
    window.addEventListener('pageshow', checkGameStatus)
    document.addEventListener('visibilitychange', handleVisibility)

    return () => {
      active = false
      window.clearInterval(interval)
      window.removeEventListener('focus', checkGameStatus)
      window.removeEventListener('pageshow', checkGameStatus)
      document.removeEventListener('visibilitychange', handleVisibility)
    }
  }, [game.game_id])

  useEffect(() => {
    if (isOrganizer && gameStatus === 'submissions_open') {
      loadProgress()
    }

    if (isOrganizer && gameStatus === 'submissions_closed') {
      loadRoundCount()
    }
  }, [
    isOrganizer,
    gameStatus,
    loadProgress,
    loadRoundCount,
  ])

  // Synchronisation temps réel
  useEffect(() => {
    let active = true

    const channel = supabase
      .channel(`game-live-${game.game_id}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'game_members',
          filter: `game_id=eq.${game.game_id}`,
        },
        async () => {
          if (!active) return

          try {
            await loadMembers()
          } catch (err) {
            console.error('Erreur arrivée joueur :', err)
          }
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'game_members',
          filter: `game_id=eq.${game.game_id}`,
        },
        async () => {
          if (!active) return

          try {
            await loadMembers()
          } catch (err) {
            console.error('Erreur modification joueur :', err)
          }
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'DELETE',
          schema: 'public',
          table: 'game_members',
        },
        async () => {
          if (!active) return

          try {
            await loadMembers()

            if (
              isOrganizer &&
              gameStatus === 'submissions_open'
            ) {
              await loadProgress()
            }
          } catch (err) {
            console.error('Erreur départ joueur :', err)
          }
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'music_submission_activity',
          filter: `game_id=eq.${game.game_id}`,
        },
        async () => {
          if (
            active &&
            isOrganizer &&
            gameStatus === 'submissions_open'
          ) {
            await loadProgress()
          }
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'games',
          filter: `id=eq.${game.game_id}`,
        },
        (payload) => {
          const updatedGame = payload.new as {
            status?: string
          }

          if (active && updatedGame.status) {
            setGameStatus(updatedGame.status)
          }
        }
      )
      .subscribe((status) => {
        if (!active) return

        setRealtimeConnected(status === 'SUBSCRIBED')

        if (
          status === 'CHANNEL_ERROR' ||
          status === 'TIMED_OUT'
        ) {
          console.error('Erreur Realtime :', status)
        }
      })

    return () => {
      active = false
      setRealtimeConnected(false)
      supabase.removeChannel(channel)
    }
  }, [
    game.game_id,
    gameStatus,
    isOrganizer,
    loadMembers,
    loadProgress,
  ])

  const loadAwards = useCallback(async () => {
    const { data: awardRows, error: awardsError } = await supabase
      .from('game_awards')
      .select('id, distinction_id, winner_user_id, points_awarded')
      .eq('game_id', game.game_id)
      .order('created_at', { ascending: true })

    if (awardsError) throw awardsError

    const rows = awardRows || []
    if (rows.length === 0) {
      setAwards([])
      return [] as GameAward[]
    }

    const distinctionIds = [...new Set(rows.map((row) => row.distinction_id))]
    const { data: distinctions, error: distinctionsError } = await supabase
      .from('game_distinctions')
      .select('id, name, description, category')
      .in('id', distinctionIds)

    if (distinctionsError) throw distinctionsError

    const distinctionById = new Map(
      (distinctions || []).map((item) => [item.id, item])
    )

    const result = rows.map((row) => {
      const distinction = distinctionById.get(row.distinction_id)
      return {
        id: row.id,
        distinction_id: row.distinction_id,
        winner_user_id: row.winner_user_id,
        points_awarded: Number(row.points_awarded) || 0,
        name: distinction?.name || 'Distinction spéciale',
        description: distinction?.description || 'Une distinction de la partie.',
        category: distinction?.category === 'humorous' ? 'humorous' as const : 'positive' as const,
      }
    })

    setAwards(result)
    return result
  }, [game.game_id])

  // Au retour sur l'écran final, recharge les distinctions déjà générées.
  // Cela permet notamment à un participant qui rejoint l'écran en retard de retrouver la cérémonie.
  useEffect(() => {
    if (gameStatus !== 'finished') return
    let active = true
    Promise.all([loadAwards(), loadMembers()])
      .then(([loadedAwards]) => {
        if (active && loadedAwards.length > 0) {
          setFinaleStage('awards')
          setAwardRevealIndex(-1)
        }
      })
      .catch((err) => {
        console.error('Erreur récupération des distinctions existantes :', err)
      })
    return () => { active = false }
  }, [gameStatus, loadAwards, loadMembers])

  // Les étapes de la finale sont diffusées aux participants par le canal privé du jeu.
  useEffect(() => {
    if (gameStatus !== 'finished') return

    let active = true
    const channel = supabase.channel(`round:${game.game_id}`, {
      config: { private: true },
    })
    finaleChannelRef.current = channel

    channel
      .on('broadcast', { event: 'finale-state' }, async ({ payload }) => {
        if (!active) return
        const stage = payload?.stage
        const index = Number(payload?.awardIndex)
        if (stage === 'provisional' || stage === 'awards' || stage === 'final') {
          setFinaleStage(stage)
        }
        if (Number.isInteger(index) && index >= -1) setAwardRevealIndex(index)
        if (stage === 'awards' || stage === 'final') {
          try {
            await Promise.all([loadAwards(), loadMembers()])
          } catch (err) {
            console.error('Erreur chargement des distinctions :', err)
            setError(err instanceof Error ? err.message : 'Impossible de charger les distinctions.')
          }
        }
      })
      .subscribe((status) => {
        if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          console.error('Erreur de synchronisation de la cérémonie :', status)
        }
      })

    return () => {
      active = false
      finaleChannelRef.current = null
      void supabase.removeChannel(channel)
    }
  }, [game.game_id, gameStatus, loadAwards, loadMembers])

  async function broadcastFinaleState(stage: 'provisional' | 'awards' | 'final', awardIndex: number) {
    const channel = finaleChannelRef.current
    if (!channel) throw new Error('La synchronisation de la cérémonie n’est pas encore prête. Réessaie dans un instant.')

    const result = await channel.send({
      type: 'broadcast',
      event: 'finale-state',
      payload: { stage, awardIndex },
    })
    if (result !== 'ok') throw new Error('La mise à jour de la cérémonie n’a pas pu être envoyée aux participants.')

    setFinaleStage(stage)
    setAwardRevealIndex(awardIndex)
  }

  async function handleStartAwardsCeremony() {
    if (!isOrganizer) return
    try {
      setActionLoading(true)
      setError('')
      // La fonction SQL est idempotente : elle n'attribue pas deux fois les bonus.
      const { data, error: rpcError } = await supabase.rpc('generate_game_awards', {
        p_game_id: game.game_id,
      })
      if (rpcError) throw rpcError
      if (data?.success === false) throw new Error(data?.message || 'La génération des distinctions a échoué.')

      const loadedAwards = await loadAwards()
      await loadMembers()
      if (loadedAwards.length === 0) {
        throw new Error(data?.message || 'Aucune distinction n’a pu être attribuée. Vérifie les critères d’éligibilité.')
      }
      await broadcastFinaleState('awards', -1)
    } catch (err) {
      console.error('Erreur lancement cérémonie :', err)
      setError(err instanceof Error ? err.message : 'Impossible de lancer la cérémonie des distinctions.')
    } finally {
      setActionLoading(false)
    }
  }

  async function handleRevealNextAward() {
    if (!isOrganizer) return
    try {
      setActionLoading(true)
      setError('')
      const nextIndex = awardRevealIndex + 1
      if (nextIndex < awards.length) {
        await broadcastFinaleState('awards', nextIndex)
      } else {
        await loadMembers()
        await broadcastFinaleState('final', awards.length)
      }
    } catch (err) {
      console.error('Erreur révélation distinction :', err)
      setError(err instanceof Error ? err.message : 'Impossible de révéler la distinction.')
    } finally {
      setActionLoading(false)
    }
  }

  async function handleCopyCode() {
    try {
      await navigator.clipboard.writeText(game.invite_code)
      setCopied(true)

      window.setTimeout(() => setCopied(false), 2000)
    } catch (err) {
      console.error(err)
      setError('Impossible de copier le code.')
    }
  }

  async function handleReady() {
    if (gameStatus !== 'waiting') return

    try {
      setActionLoading(true)
      setError('')

      await setMyReady(game.game_id, !isReady)
      await loadMembers()
    } catch (err) {
      console.error(err)

      setError(
        err instanceof Error
          ? err.message
          : 'Impossible de modifier ton statut.'
      )
    } finally {
      setActionLoading(false)
    }
  }

  async function handleAppoint(memberId: string) {
    try {
      setActionLoading(true)
      setError('')
      setSuccess('')

      await appointSecondOrganizer(game.game_id, memberId)
      await loadMembers()

      setSuccess('Le deuxième organisateur a été nommé.')
    } catch (err) {
      console.error(err)

      setError(
        err instanceof Error
          ? err.message
          : 'Impossible de nommer cet organisateur.'
      )
    } finally {
      setActionLoading(false)
    }
  }

  async function handleStart() {
    if (players.length < 1) {
      setError('Il faut au moins un joueur pour lancer la partie.')
      return
    }

    try {
      setActionLoading(true)
      setError('')
      setSuccess('')

      const result = await startGame(game.game_id)

      if (!result?.success) {
        throw new Error(
          result?.message || 'Le lancement a échoué.'
        )
      }

      setGameStatus('submissions_open')
      await loadGame()

      setSuccess('Les soumissions sont maintenant ouvertes.')
    } catch (err) {
      console.error('Erreur lancement :', err)

      setError(
        err instanceof Error
          ? err.message
          : 'Impossible de lancer la partie.'
      )
    } finally {
      setActionLoading(false)
    }
  }

  async function handleCloseSubmissions() {
    const confirmed = window.confirm(
      'Clôturer les dépôts musicaux ? Les joueurs ne pourront plus ajouter ni modifier leurs morceaux.'
    )

    if (!confirmed) return

    try {
      setActionLoading(true)
      setError('')
      setSuccess('')

      await closeSubmissions(game.game_id)

      setGameStatus('submissions_closed')
      await loadGame()

      setSuccess('Les dépôts musicaux sont clôturés.')
    } catch (err) {
      console.error('Erreur clôture des dépôts :', err)

      setError(
        err instanceof Error
          ? err.message
          : 'Impossible de clôturer les dépôts.'
      )
    } finally {
      setActionLoading(false)
    }
  }

  async function handlePrepareRounds() {
    if (roundCount > 0) {
      setError('Les manches ont déjà été préparées.')
      return
    }

    const confirmed = window.confirm(
      'Préparer les manches ? Toutes les musiques déposées seront mélangées aléatoirement. Cette action ne pourra pas être répétée.'
    )

    if (!confirmed) return

    try {
      setActionLoading(true)
      setError('')
      setSuccess('')

      const result = await prepareGameRounds(game.game_id)

      await loadRoundCount()

      setSuccess(
        `${result.round_count} manche(s) ont été préparées avec succès !`
      )
    } catch (err) {
      console.error('Erreur préparation des manches :', err)

      setError(
        err instanceof Error
          ? err.message
          : 'Impossible de préparer les manches.'
      )
    } finally {
      setActionLoading(false)
    }
  }

  const handleGameCompleted = useCallback(() => {
    setGameStatus('finished')
    setFinaleStage('provisional')
    setAwards([])
    setAwardRevealIndex(-1)
    void loadGame()
    void loadMembers()
  }, [loadGame, loadMembers])

  async function handleStartNextRound() {
    if (!isOrganizer) return

    const confirmed = window.confirm(
      'Lancer la prochaine manche ? Tous les participants verront la musique.'
    )

    if (!confirmed) return

    try {
      setActionLoading(true)
      setError('')
      setSuccess('')

      const result = await startNextRound(game.game_id)

      if (!result?.success) {
        throw new Error(
          result?.message || 'Impossible de lancer la manche.'
        )
      }

      if (result.completed) {
        setGameStatus('finished')
        await loadGame()
        await loadMembers()
        setFinaleStage('provisional')
        setAwards([])
        setAwardRevealIndex(-1)
        setSuccess('Toutes les manches sont terminées ! Place à la cérémonie finale.')
        return
      }

      setGameStatus('playing')
      await loadGame()

      setSuccess(
        `La manche ${result.round_number} vient de commencer !`
      )
    } catch (err) {
      console.error('Erreur lancement manche :', err)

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
      setActionLoading(true)
      setError('')

      await leaveGame(game.game_id)
      onLeave()
    } catch (err) {
      console.error(err)

      setError(
        err instanceof Error
          ? err.message
          : 'Impossible de quitter la partie.'
      )

      setActionLoading(false)
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-[400px] flex-col items-center justify-center gap-4 text-white">
        <LoaderCircle
          size={34}
          className="animate-spin text-amber-400"
        />
        <p className="text-sm text-white/60">
          Chargement de la partie...
        </p>
      </div>
    )
  }

  // Finale : classement provisoire, distinctions, puis classement final.
  if (gameStatus === 'finished') {
    const rankedPlayers = [...players].sort(
      (a, b) => (Number(b.total_points) || 0) - (Number(a.total_points) || 0)
    )
    const visibleAwards = awards.slice(0, Math.max(0, awardRevealIndex + 1))
    const currentAward = awardRevealIndex >= 0 ? awards[awardRevealIndex] : null
    const winner = currentAward
      ? members.find((member) => member.user_id === currentAward.winner_user_id)
      : undefined

    const renderRanking = (title: string, subtitle: string) => (
      <section className="overflow-hidden rounded-3xl border border-amber-400/20 bg-[#171717] shadow-xl">
        <div className="border-b border-white/5 bg-gradient-to-r from-amber-400/10 via-transparent to-red-400/5 p-5 sm:p-6">
          <div className="flex items-center gap-3">
            <Trophy size={25} className="text-amber-300" />
            <div>
              <h2 className="text-xl font-black">{title}</h2>
              <p className="mt-1 text-xs text-white/45">{subtitle}</p>
            </div>
          </div>
        </div>
        <div className="space-y-2 p-4 sm:p-5">
          {rankedPlayers.map((member, index) => {
            const points = Number(member.total_points) || 0
            const previous = index > 0 ? Number(rankedPlayers[index - 1].total_points) || 0 : null
            const rank = previous === points && index > 0
              ? rankedPlayers.findIndex((player) => (Number(player.total_points) || 0) === points) + 1
              : index + 1
            const medal = rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : `${rank}.`
            return (
              <div key={member.id} className={`flex items-center gap-3 rounded-2xl border px-3 py-3 sm:px-4 ${member.user_id === currentUserId ? 'border-amber-400/30 bg-amber-400/[0.07]' : 'border-white/5 bg-white/[0.025]'}`}>
                <div className="w-8 shrink-0 text-center text-lg font-black text-white/55">{medal}</div>
                <img src={`/avatars/${member.avatar_id || 'pere-noel'}.png`} alt={AVATAR_NAMES[member.avatar_id] || 'Avatar'} className="h-11 w-11 shrink-0 rounded-xl object-cover" />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-bold">{member.nickname}{member.user_id === currentUserId && <span className="ml-2 text-xs font-medium text-amber-300">Toi</span>}</p>
                </div>
                <p className="shrink-0 text-xl font-black tabular-nums text-amber-300">{points} <span className="text-xs font-semibold">pts</span></p>
              </div>
            )
          })}
        </div>
      </section>
    )

    return (
      <div className="mx-auto w-full max-w-5xl space-y-6 pb-10 text-white">
        <section className="relative overflow-hidden rounded-[2rem] border border-amber-400/25 bg-gradient-to-br from-[#241b0b] via-[#171717] to-[#190d12] p-7 text-center shadow-2xl sm:p-10">
          <div className="pointer-events-none absolute -left-20 -top-20 h-64 w-64 rounded-full bg-amber-400/10 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-24 -right-16 h-64 w-64 rounded-full bg-red-500/10 blur-3xl" />
          <div className="relative">
            <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl border border-amber-300/25 bg-amber-300/10">
              {finaleStage === 'awards' ? <Sparkles size={34} className="text-amber-300" /> : <Trophy size={34} className="text-amber-300" />}
            </div>
            <p className="text-xs font-black uppercase tracking-[0.3em] text-amber-300">Secret Santa Music</p>
            <h1 className="mt-3 text-3xl font-black sm:text-5xl">{finaleStage === 'provisional' ? 'Les manches sont terminées !' : finaleStage === 'awards' ? 'La cérémonie des distinctions' : 'Le classement final'}</h1>
            <p className="mx-auto mt-3 max-w-xl text-sm leading-6 text-white/60">
              {finaleStage === 'provisional'
                ? 'Voici le classement provisoire après les manches. Mais rien n’est encore joué : les distinctions de Noël vont bientôt ajouter leurs précieux bonus !'
                : finaleStage === 'awards'
                  ? 'Les distinctions récompensent les performances et les moments mémorables. Chaque révélation peut encore changer le classement !'
                  : 'Les distinctions ont été attribuées et les bonus ajoutés. Voici enfin le classement définitif de la partie !'}
            </p>
          </div>
        </section>

        {finaleStage === 'provisional' && (
          <>
            {renderRanking('Classement provisoire', 'Scores des manches uniquement — les bonus des distinctions ne sont pas encore comptabilisés.')}
            <section className="rounded-3xl border border-amber-400/20 bg-[#151515] p-6 text-center">
              <Sparkles className="mx-auto mb-3 text-amber-300" size={28} />
              <h2 className="text-xl font-black">La suite arrive…</h2>
              <p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-white/55">Place maintenant à 4 ou 5 distinctions, positives ou humoristiques, qui rapporteront des points bonus à leurs gagnants.</p>
              {isOrganizer ? (
                <button type="button" onClick={handleStartAwardsCeremony} disabled={actionLoading} className="mt-5 flex w-full max-w-sm mx-auto items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-500 to-yellow-400 px-6 py-4 font-black text-black shadow-lg shadow-amber-500/10 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60">
                  {actionLoading ? <LoaderCircle size={19} className="animate-spin" /> : <Sparkles size={19} />}
                  Lancer la cérémonie des distinctions
                </button>
              ) : (
                <div className="mt-5 inline-flex rounded-full border border-amber-400/20 bg-amber-400/5 px-5 py-3 text-sm font-semibold text-amber-200/80">L’organisateur va lancer la cérémonie…</div>
              )}
            </section>
          </>
        )}

        {finaleStage === 'awards' && (
          <>
            <section className="rounded-3xl border border-white/10 bg-[#151515] p-5 shadow-xl sm:p-7">
              <div className="mb-5 flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.25em] text-amber-300">Récompenses de Noël</p>
                  <h2 className="mt-2 text-2xl font-black">Les distinctions</h2>
                </div>
                <span className="rounded-full border border-amber-400/20 bg-amber-400/10 px-3 py-1.5 text-xs font-black text-amber-300">{Math.max(0, awardRevealIndex + 1)} / {awards.length}</span>
              </div>
              {currentAward && winner ? (
                <>
                  <style>{`
                    @keyframes awardRevealIn {
                      0% { opacity: 0; transform: translateY(18px) scale(.97); filter: blur(5px); }
                      65% { opacity: 1; transform: translateY(-3px) scale(1.015); filter: blur(0); }
                      100% { opacity: 1; transform: translateY(0) scale(1); filter: blur(0); }
                    }
                    @keyframes awardAvatarPop {
                      0% { opacity: 0; transform: scale(.55) rotate(-8deg); }
                      70% { opacity: 1; transform: scale(1.12) rotate(3deg); }
                      100% { opacity: 1; transform: scale(1) rotate(0); }
                    }
                    @keyframes awardPointsGlow {
                      0% { opacity: 0; transform: translateY(10px) scale(.75); text-shadow: 0 0 0 rgba(250,204,21,0); }
                      65% { opacity: 1; transform: translateY(-2px) scale(1.12); text-shadow: 0 0 24px rgba(250,204,21,.75); }
                      100% { opacity: 1; transform: translateY(0) scale(1); text-shadow: 0 0 12px rgba(250,204,21,.25); }
                    }
                    @keyframes awardSparkle {
                      0%, 100% { opacity: .35; transform: scale(.8) rotate(-12deg); }
                      50% { opacity: 1; transform: scale(1.15) rotate(12deg); }
                    }
                  `}</style>
                  <div key={currentAward.id} className={`relative isolate overflow-hidden rounded-2xl border p-6 text-center ${currentAward.category === 'humorous' ? 'border-fuchsia-400/25 bg-fuchsia-400/[0.06]' : 'border-amber-400/25 bg-amber-400/[0.06]'}`} style={{ animation: 'awardRevealIn 650ms cubic-bezier(.2,.8,.2,1) both' }}>
                    <Sparkles aria-hidden="true" size={27} className="pointer-events-none absolute left-7 top-7 text-amber-300/70" style={{ animation: 'awardSparkle 2s ease-in-out infinite' }} />
                    <Sparkles aria-hidden="true" size={20} className="pointer-events-none absolute right-8 top-12 text-amber-200/50" style={{ animation: 'awardSparkle 2.4s ease-in-out infinite .3s' }} />
                    <div className="relative text-5xl" style={{ animation: 'awardAvatarPop 700ms cubic-bezier(.2,.8,.2,1) 100ms both' }}>{currentAward.category === 'humorous' ? '🎭' : '🏆'}</div>
                    <p className="mt-4 text-[10px] font-black uppercase tracking-[0.25em] text-white/45">{currentAward.category === 'humorous' ? 'Distinction humoristique' : 'Distinction positive'}</p>
                    <h3 className="mt-2 text-2xl font-black">{currentAward.name}</h3>
                    <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-white/60">{currentAward.description}</p>
                    <div className="mx-auto mt-6 w-fit rounded-[1.6rem] border border-amber-300/25 bg-black/20 p-1.5 shadow-[0_0_35px_rgba(250,204,21,0.12)]" style={{ animation: 'awardAvatarPop 750ms cubic-bezier(.2,.8,.2,1) 220ms both' }}>
                      <img src={`/avatars/${winner.avatar_id || 'pere-noel'}.png`} alt={AVATAR_NAMES[winner.avatar_id] || 'Avatar'} className="h-24 w-24 rounded-[1.2rem] object-cover" />
                    </div>
                    <p className="mt-4 text-2xl font-black">{winner.nickname}</p>
                    <div className="mt-3 inline-flex items-center gap-2 rounded-full border border-amber-300/25 bg-amber-300/10 px-5 py-2.5 text-lg font-black text-amber-300" style={{ animation: 'awardPointsGlow 850ms cubic-bezier(.2,.8,.2,1) 420ms both' }}>
                      <Sparkles size={17} /> +{currentAward.points_awarded} points bonus
                    </div>
                  </div>
                </>
              ) : (
                <div className="rounded-2xl border border-white/10 bg-white/[0.025] px-5 py-10 text-center">
                  <Sparkles size={30} className="mx-auto text-amber-300" />
                  <p className="mt-3 font-bold">La prochaine distinction va être révélée…</p>
                </div>
              )}
              {visibleAwards.length > 0 && (
                <div className="mt-5 grid gap-2 sm:grid-cols-2">
                  {visibleAwards.map((award, index) => {
                    const member = members.find((item) => item.user_id === award.winner_user_id)
                    return <div key={award.id} className="rounded-xl border border-white/5 bg-white/[0.025] px-4 py-3 text-sm"><span className="font-bold">{index + 1}. {award.name}</span><span className="block mt-1 text-white/50">{member?.nickname || 'Joueur'} · +{award.points_awarded} pts</span></div>
                  })}
                </div>
              )}
              {isOrganizer ? (
                <button type="button" onClick={handleRevealNextAward} disabled={actionLoading || awards.length === 0} className="mt-6 flex w-full max-w-sm mx-auto items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-500 to-yellow-400 px-6 py-4 font-black text-black transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60">
                  {actionLoading ? <LoaderCircle size={19} className="animate-spin" /> : <Sparkles size={19} />}
                  {awardRevealIndex + 1 < awards.length ? (awardRevealIndex < 0 ? 'Révéler la première distinction' : 'Révéler la distinction suivante') : 'Découvrir le classement final'}
                </button>
              ) : (
                <p className="mt-6 text-center text-sm text-amber-200/70">L’organisateur va révéler la suite de la cérémonie…</p>
              )}
            </section>
          </>
        )}

        {finaleStage === 'final' && (
          <>
            <section className="rounded-3xl border border-amber-400/20 bg-[#151515] p-6 text-center">
              <div className="text-5xl">🎉</div>
              <h2 className="mt-3 text-2xl font-black">Bravo à tous les participants !</h2>
              <p className="mt-2 text-sm text-white/55">Les points des manches et les bonus des distinctions sont maintenant réunis.</p>
            </section>
            {renderRanking('Classement final', 'Scores des manches + bonus des distinctions.')}
            <section className="rounded-3xl border border-white/10 bg-[#151515] p-5">
              <h2 className="mb-4 text-lg font-black">Récapitulatif des distinctions</h2>
              <div className="space-y-2">
                {awards.map((award) => {
                  const member = members.find((item) => item.user_id === award.winner_user_id)
                  return <div key={award.id} className="flex items-center justify-between gap-3 rounded-xl border border-white/5 bg-white/[0.025] px-4 py-3"><div className="min-w-0"><p className="truncate font-bold">{award.name}</p><p className="text-xs text-white/45">{member?.nickname || 'Joueur'}</p></div><span className="shrink-0 font-black text-amber-300">+{award.points_awarded} pts</span></div>
                })}
              </div>
            </section>
          </>
        )}

        {error && <p className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">{error}</p>}
        <button type="button" onClick={handleLeave} disabled={actionLoading} className="flex w-full items-center justify-center gap-2 rounded-2xl border border-red-500/25 bg-red-500/5 px-5 py-4 font-bold text-red-400 transition hover:bg-red-500/15 disabled:opacity-50">
          <LogOut size={19} /> Quitter la partie
        </button>
      </div>
    )
  }

  // Écran de manche : lecture, vote et révélation.
  if (
    gameStatus === 'playing' ||
    gameStatus === 'voting' ||
    gameStatus === 'reveal'
  ) {
    const rankedPlayers = [...players].sort(
      (a, b) => (Number(b.total_points) || 0) - (Number(a.total_points) || 0)
    )

    return (
      <div className="mx-auto w-full max-w-5xl space-y-4 pb-8">
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => setShowLeaderboard((visible) => !visible)}
            className="flex items-center gap-2 rounded-xl border border-amber-400/25 bg-[#171717] px-4 py-2.5 text-sm font-bold text-amber-300 transition hover:bg-amber-400/10"
          >
            {showLeaderboard ? <X size={17} /> : <Trophy size={17} />}
            {showLeaderboard ? 'Fermer le classement' : 'Classement'}
          </button>
        </div>

        {showLeaderboard && (
          <section className="overflow-hidden rounded-3xl border border-amber-400/20 bg-[#171717] text-white shadow-2xl">
            <div className="border-b border-white/5 bg-gradient-to-r from-amber-400/10 via-transparent to-red-400/5 p-5 sm:p-6">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-400/10">
                  <Trophy size={23} className="text-amber-400" />
                </div>
                <div>
                  <h2 className="text-xl font-black">Classement général</h2>
                  <p className="mt-1 text-xs text-white/45">Les points cumulés de la partie</p>
                </div>
              </div>
            </div>

            <div className="space-y-2 p-4 sm:p-5">
              {rankedPlayers.length === 0 ? (
                <p className="py-6 text-center text-sm text-white/45">Aucun joueur dans cette partie.</p>
              ) : (
                rankedPlayers.map((member, index) => {
                  const points = Number(member.total_points) || 0
                  const previous = index > 0
                    ? Number(rankedPlayers[index - 1].total_points) || 0
                    : null
                  const rank = previous === points && index > 0
                    ? (rankedPlayers.findIndex((player) => (Number(player.total_points) || 0) === points) + 1)
                    : index + 1
                  const medal = rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : null

                  return (
                    <div
                      key={member.id}
                      className={`flex items-center gap-3 rounded-2xl border px-3 py-3 sm:px-4 ${
                        member.user_id === currentUserId
                          ? 'border-amber-400/30 bg-amber-400/[0.07]'
                          : 'border-white/5 bg-white/[0.025]'
                      }`}
                    >
                      <div className="w-8 shrink-0 text-center text-lg font-black text-white/45">
                        {medal || `${rank}.`}
                      </div>
                      <img
                        src={`/avatars/${member.avatar_id || 'pere-noel'}.png`}
                        alt={AVATAR_NAMES[member.avatar_id] || 'Avatar'}
                        className="h-11 w-11 shrink-0 rounded-xl object-cover"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-bold">
                          {member.nickname}
                          {member.user_id === currentUserId && (
                            <span className="ml-2 text-xs font-medium text-amber-300">Toi</span>
                          )}
                        </p>
                        <p className="mt-0.5 text-xs text-white/40">
                          {rank === 1 ? 'En tête' : `Position ${rank}`}
                        </p>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="text-xl font-black tabular-nums text-amber-300">{points}</p>
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-white/35">points</p>
                      </div>
                    </div>
                  )
                })
              )}
            </div>
          </section>
        )}

        <GameRound
          gameId={game.game_id}
          isOrganizer={isOrganizer}
          onLeave={onLeave}
          onGameCompleted={handleGameCompleted}
        />
      </div>
    )
  }

  if (gameStatus === 'submissions_open' && !isOrganizer) {
    return (
      <div className="space-y-5">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 rounded-2xl border border-amber-400/20 bg-amber-400/5 p-4 text-white">
          <div className="flex items-center gap-3">
            <Music className="text-amber-400" size={22} />
            <div>
              <p className="font-bold">Phase de soumission</p>
              <p className="text-xs text-white/50">
                Enregistre entre une et trois musiques.
              </p>
            </div>
          </div>

          <span className="rounded-full bg-amber-400/10 px-3 py-1 text-xs font-semibold text-amber-400">
            En cours
          </span>
        </div>

        <MusicSubmission
          gameId={game.game_id}
          nickname={game.nickname}
        />

        <button
          type="button"
          onClick={handleLeave}
          disabled={actionLoading}
          className="flex items-center gap-2 text-sm text-white/40 transition hover:text-red-400"
        >
          <LogOut size={16} />
          Quitter la partie
        </button>
      </div>
    )
  }

  if (gameStatus === 'submissions_open' && isOrganizer) {
    return (
      <main className="mx-auto w-full max-w-5xl space-y-6 pb-10 text-white">
        <header className="relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-[#20201d] via-[#151515] to-[#251515] p-6 sm:p-8">
          <div className="pointer-events-none absolute -right-12 -top-16 h-56 w-56 rounded-full bg-amber-500/10 blur-3xl" />

          <div className="relative">
            <div className="mb-4 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.25em] text-amber-400">
              <ShieldCheck size={16} />
              Espace organisateur
            </div>

            <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
              <div>
                <h1 className="text-3xl font-black tracking-tight sm:text-4xl">
                  Gestion des soumissions
                </h1>
                <p className="mt-3 max-w-xl text-sm leading-6 text-white/55">
                  Suis en direct les dépôts et l'avancement des participants.
                </p>
              </div>

              <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-amber-400/20 bg-amber-400/10">
                <Crown size={32} className="text-amber-400" />
              </div>
            </div>

            <div className="mt-5 flex items-center gap-2 text-xs">
              <span
                className={`h-2 w-2 rounded-full ${
                  realtimeConnected ? 'bg-emerald-400' : 'bg-amber-400'
                }`}
              />
              <span className="text-white/50">
                {realtimeConnected
                  ? 'Synchronisation en temps réel active'
                  : 'Connexion à la synchronisation...'}
              </span>
            </div>
          </div>
        </header>

        {error && (
          <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">
            {error}
          </div>
        )}

        {success && (
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-300">
            {success}
          </div>
        )}

        <section className="rounded-3xl border border-red-400/20 bg-red-400/5 p-5 sm:p-6">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <h2 className="font-bold text-white">
                Clôturer les dépôts
              </h2>
              <p className="mt-1 max-w-2xl text-sm leading-6 text-white/50">
                Les joueurs ne pourront plus ajouter ni modifier leurs morceaux.
              </p>
            </div>

            <button
              type="button"
              onClick={handleCloseSubmissions}
              disabled={actionLoading}
              className="flex shrink-0 items-center justify-center gap-2 rounded-xl bg-red-500 px-5 py-3 text-sm font-bold text-white transition hover:bg-red-400 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {actionLoading ? (
                <LoaderCircle size={18} className="animate-spin" />
              ) : (
                <ShieldCheck size={18} />
              )}
              Clôturer les dépôts
            </button>
          </div>
        </section>

        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-white/10 bg-[#171717] p-5">
            <div className="mb-3 flex items-center gap-2 text-white/45">
              <Users size={18} />
              <span className="text-sm">Participants</span>
            </div>
            <p className="text-3xl font-black">{progress.length}</p>
          </div>

          <div className="rounded-2xl border border-white/10 bg-[#171717] p-5">
            <div className="mb-3 flex items-center gap-2 text-white/45">
              <Music size={18} />
              <span className="text-sm">Musiques déposées</span>
            </div>
            <p className="text-3xl font-black">{totalSubmitted}</p>
            <p className="mt-1 text-xs text-white/35">
              Maximum : {totalExpected}
            </p>
          </div>

          <div className="rounded-2xl border border-white/10 bg-[#171717] p-5">
            <div className="mb-3 flex items-center gap-2 text-white/45">
              <CircleCheck size={18} />
              <span className="text-sm">Joueurs ayant commencé</span>
            </div>
            <p className="text-3xl font-black">
              {completedPlayers}/{progress.length}
            </p>
            <p className="mt-1 text-xs text-white/35">
              Au moins une musique
            </p>
          </div>

          <div className="rounded-2xl border border-white/10 bg-[#171717] p-5">
            <div className="mb-3 flex items-center gap-2 text-white/45">
              <Clock size={18} />
              <span className="text-sm">En attente</span>
            </div>
            <p className="text-3xl font-black">{incompletePlayers}</p>
            <p className="mt-1 text-xs text-white/35">
              Sans musique déposée
            </p>
          </div>
        </section>

        <section className="rounded-3xl border border-white/10 bg-[#171717] p-5 sm:p-6">
          <div className="mb-3 flex items-center justify-between gap-3">
            <div>
              <h2 className="font-bold">Progression générale</h2>
              <p className="mt-1 text-xs text-white/40">
                Joueurs ayant déposé au moins une musique.
              </p>
            </div>

            <span className="text-xl font-black text-amber-400">
              {globalProgress}%
            </span>
          </div>

          <div className="h-3 overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-gradient-to-r from-amber-500 to-yellow-300 transition-all duration-500"
              style={{ width: `${globalProgress}%` }}
            />
          </div>

          <div className="mt-3 flex justify-between text-xs text-white/40">
            <span>{startedPlayers} joueur(s) ayant commencé</span>
            <span>{completedPlayers} joueur(s) ayant terminé</span>
          </div>
        </section>

        <section className="overflow-hidden rounded-3xl border border-white/10 bg-[#171717]">
          <div className="border-b border-white/5 p-5 sm:px-6">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold">
                  Progression des joueurs
                </h2>
                <p className="mt-1 text-xs text-white/40">
                  Minimum 1 musique, maximum 3 par joueur.
                </p>
              </div>

              {progressLoading && (
                <LoaderCircle
                  size={18}
                  className="animate-spin text-amber-400"
                />
              )}
            </div>
          </div>

          <div className="divide-y divide-white/5">
            {progress.length === 0 ? (
              <div className="p-8 text-center">
                <Users
                  size={30}
                  className="mx-auto mb-3 text-white/20"
                />
                <p className="font-semibold text-white/70">
                  Aucun joueur pour le moment
                </p>
              </div>
            ) : (
              progress.map((member) => {
                const count = member.submission_count
                const percentage = Math.min((count / 3) * 100, 100)

                return (
                  <div key={member.member_id} className="p-5 sm:px-6">
                    <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                      <div className="flex items-center gap-3">
                        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/5">
                          <Music2 size={20} className="text-amber-400" />
                        </div>

                        <div>
                          <p className="font-semibold">{member.nickname}</p>
                          <p className="mt-1 text-xs text-white/40">
                            {count}/3 musiques déposées
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-3 sm:w-56">
                        <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/10">
                          <div
                            className={`h-full rounded-full transition-all ${
                              count >= 1
                                ? 'bg-emerald-400'
                                : 'bg-amber-400'
                            }`}
                            style={{ width: `${percentage}%` }}
                          />
                        </div>

                        {count >= 1 ? (
                          <CircleCheck
                            size={19}
                            className="shrink-0 text-emerald-400"
                          />
                        ) : (
                          <Clock
                            size={19}
                            className="shrink-0 text-amber-400"
                          />
                        )}
                      </div>
                    </div>

                    <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-xs text-white/40">
                      <span>
                        <Clock size={13} className="mr-1 inline" />
                        Dernière activité : {formatDate(member.last_activity)}
                      </span>
                      <span>
                        <Music size={13} className="mr-1 inline" />
                        {member.added_count} dépôt(s)
                      </span>
                      <span>
                        <RefreshCw size={13} className="mr-1 inline" />
                        {member.modified_count} modification(s)
                      </span>
                    </div>
                  </div>
                )
              })
            )}
          </div>
        </section>

        <section className="rounded-3xl border border-amber-400/15 bg-amber-400/5 p-5 sm:p-6">
          <div className="mb-4 flex items-center gap-2">
            <Clock size={20} className="text-amber-400" />
            <h2 className="font-bold">Joueurs en attente</h2>
          </div>

          {incompletePlayers === 0 ? (
            <p className="text-sm text-emerald-300">
              Tous les joueurs ont déposé au moins une musique !
            </p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {progress
                .filter((member) => member.submission_count === 0)
                .map((member) => (
                  <span
                    key={member.member_id}
                    className="rounded-xl border border-amber-400/20 bg-black/20 px-3 py-2 text-sm text-amber-200"
                  >
                    {member.nickname}
                  </span>
                ))}
            </div>
          )}
        </section>

        <section className="rounded-2xl border border-white/10 bg-[#171717] p-5">
          <div className="flex gap-3">
            <ShieldCheck
              size={21}
              className="mt-0.5 shrink-0 text-amber-400"
            />
            <div>
              <h3 className="font-bold text-amber-300">
                Confidentialité des soumissions
              </h3>
              <p className="mt-1 text-sm leading-6 text-white/55">
                Les titres, artistes et liens restent cachés.
                Seules les statistiques de progression sont visibles.
              </p>
            </div>
          </div>
        </section>

        <button
          type="button"
          onClick={handleLeave}
          disabled={actionLoading}
          className="flex items-center gap-2 text-sm text-white/40 transition hover:text-red-400"
        >
          <LogOut size={16} />
          Quitter la partie
        </button>
      </main>
    )
  }

  if (gameStatus === 'submissions_closed' && isOrganizer) {
    return (
      <main className="mx-auto w-full max-w-5xl space-y-6 pb-10 text-white">
        <header className="rounded-3xl border border-white/10 bg-gradient-to-br from-[#20201d] via-[#151515] to-[#251515] p-6 sm:p-8">
          <div className="mb-4 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.25em] text-amber-400">
            <Crown size={16} />
            Espace organisateur
          </div>

          <h1 className="text-3xl font-black sm:text-4xl">
            Préparation des manches
          </h1>

          <p className="mt-3 max-w-2xl text-sm leading-6 text-white/55">
            Les dépôts sont terminés. Tu peux maintenant mélanger les morceaux
            pour préparer le déroulement de la partie.
          </p>
        </header>

        {error && (
          <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">
            {error}
          </div>
        )}

        {success && (
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-300">
            {success}
          </div>
        )}

        <section className="rounded-3xl border border-white/10 bg-[#171717] p-6">
          <div className="flex items-center gap-4">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-400/10">
              <Music size={27} className="text-amber-400" />
            </div>

            <div>
              <p className="text-sm text-white/45">
                Nombre de manches préparées
              </p>
              <p className="text-3xl font-black text-amber-400">
                {roundsLoading ? '...' : roundCount}
              </p>
            </div>
          </div>
        </section>

        <section className="rounded-3xl border border-amber-400/20 bg-amber-400/5 p-6">
          <div className="mb-5 flex items-center gap-3">
            <Shuffle size={24} className="text-amber-400" />
            <h2 className="text-xl font-bold">
              Mélange aléatoire des morceaux
            </h2>
          </div>

          <p className="mb-6 text-sm leading-7 text-white/55">
            Chaque morceau déposé devient une manche. L'ordre est choisi
            aléatoirement et les propriétaires sont conservés dans la base
            sécurisée. Les joueurs ne peuvent pas consulter cette liste.
          </p>

          {roundCount > 0 ? (
            <div className="rounded-2xl border border-emerald-400/20 bg-emerald-400/5 p-5">
              <div className="flex items-center gap-3">
                <CircleCheck size={25} className="text-emerald-400" />
                <div>
                  <p className="font-bold text-emerald-300">
                    Manches préparées
                  </p>
                  <p className="mt-1 text-sm text-white/50">
                    {roundCount} morceau(x) ont été enregistrés dans l'ordre
                    aléatoire.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleStartNextRound}
                disabled={actionLoading || roundsLoading}
                className="mt-6 flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-500 to-yellow-500 px-5 py-4 font-bold text-black transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {actionLoading ? (
                  <LoaderCircle size={20} className="animate-spin" />
                ) : (
                  <Play size={20} />
                )}
                Lancer la première manche
              </button>
            </div>
          ) : (
            <>
              <div className="mb-6 space-y-3">
                <div className="flex items-center gap-3 text-sm text-white/70">
                  <CircleCheck size={17} className="text-emerald-400" />
                  Dépôts musicaux clôturés
                </div>
                <div className="flex items-center gap-3 text-sm text-white/70">
                  <CircleCheck size={17} className="text-emerald-400" />
                  Propriétaires conservés secrètement
                </div>
                <div className="flex items-center gap-3 text-sm text-white/70">
                  <CircleCheck size={17} className="text-emerald-400" />
                  Ordre des morceaux mélangé aléatoirement
                </div>
              </div>

              <button
                type="button"
                onClick={handlePrepareRounds}
                disabled={actionLoading || roundsLoading}
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-500 to-yellow-500 px-5 py-4 font-bold text-black transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {actionLoading ? (
                  <LoaderCircle size={20} className="animate-spin" />
                ) : (
                  <Shuffle size={20} />
                )}
                Préparer les manches
              </button>
            </>
          )}
        </section>

        <section className="rounded-2xl border border-white/10 bg-[#171717] p-5">
          <div className="flex gap-3">
            <ShieldCheck
              size={21}
              className="mt-0.5 shrink-0 text-amber-400"
            />
            <div>
              <h3 className="font-bold text-amber-300">
                Confidentialité
              </h3>
              <p className="mt-1 text-sm leading-6 text-white/50">
                Les titres, artistes et propriétaires ne sont pas accessibles
                aux joueurs pendant cette préparation.
              </p>
            </div>
          </div>
        </section>

        <button
          type="button"
          onClick={handleLeave}
          disabled={actionLoading}
          className="flex items-center gap-2 text-sm text-white/40 transition hover:text-red-400"
        >
          <LogOut size={16} />
          Quitter la partie
        </button>
      </main>
    )
  }

  if (gameStatus === 'submissions_closed' && !isOrganizer) {
    return (
      <main className="mx-auto max-w-4xl space-y-5 text-white">
        <section className="rounded-3xl border border-white/10 bg-[#171717] p-8 text-center">
          <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-400/10">
            <Headphones size={30} className="text-amber-400" />
          </div>

          <h1 className="text-2xl font-black">
            Les dépôts sont clôturés
          </h1>

          <p className="mt-3 text-sm leading-6 text-white/50">
            Tes morceaux ont été enregistrés. Les organisateurs préparent
            maintenant les manches. Tu seras informé lorsque la partie
            commencera.
          </p>
        </section>

        <button
          type="button"
          onClick={handleLeave}
          disabled={actionLoading}
          className="flex items-center gap-2 text-sm text-white/40 hover:text-red-400"
        >
          <LogOut size={16} />
          Quitter la partie
        </button>
      </main>
    )
  }

  // Autres phases
  if (gameStatus !== 'waiting') {
    return (
      <main className="mx-auto max-w-4xl space-y-5 text-white">
        <section className="rounded-3xl border border-white/10 bg-[#171717] p-8 text-center">
          <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-400/10">
            <Headphones size={30} className="text-amber-400" />
          </div>

          <h1 className="text-2xl font-black">
            La partie est en cours
          </h1>

          <p className="mt-3 text-sm text-white/50">
            La phase actuelle est : {gameStatus}
          </p>
        </section>

        {error && (
          <p className="rounded-xl bg-red-500/10 p-4 text-sm text-red-300">
            {error}
          </p>
        )}

        <button
          type="button"
          onClick={handleLeave}
          disabled={actionLoading}
          className="flex items-center gap-2 text-sm text-white/40 hover:text-red-400"
        >
          <LogOut size={16} />
          Quitter la partie
        </button>
      </main>
    )
  }

  // Salle d'attente
  return (
    <main className="mx-auto w-full max-w-5xl space-y-6 pb-10 text-white">
      <header className="rounded-3xl border border-white/10 bg-gradient-to-br from-[#20201d] via-[#151515] to-[#251515] p-6 sm:p-8">
        <div className="mb-4 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.25em] text-amber-400">
          <Sparkles size={16} />
          Secret Santa Music
        </div>

        <h1 className="text-3xl font-black sm:text-4xl">
          Salle d'attente
        </h1>

        <p className="mt-3 text-sm text-white/55">
          Préparez-vous, la soirée musicale va bientôt commencer.
        </p>

        <div className="mt-7 rounded-2xl border border-white/10 bg-black/20 p-5">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-white/40">
            Code d'invitation
          </p>

          <div className="flex items-center justify-between gap-3">
            <span className="text-3xl font-black tracking-[0.2em] text-amber-400">
              {game.invite_code}
            </span>

            <button
              type="button"
              onClick={handleCopyCode}
              className="flex items-center gap-2 rounded-xl bg-amber-400 px-4 py-3 text-sm font-bold text-black transition hover:bg-amber-300"
            >
              {copied ? <Check size={17} /> : <Copy size={17} />}
              {copied ? 'Copié' : 'Copier'}
            </button>
          </div>
        </div>

        <div className="mt-4 flex items-center gap-2 text-xs">
          <span
            className={`h-2 w-2 rounded-full ${
              realtimeConnected ? 'bg-emerald-400' : 'bg-amber-400'
            }`}
          />
          <span className="text-white/50">
            {realtimeConnected
              ? 'Lobby synchronisé en temps réel'
              : 'Connexion à la synchronisation...'}
          </span>
        </div>
      </header>

      {error && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">
          {error}
        </div>
      )}

      {success && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-300">
          {success}
        </div>
      )}

      {/* Participants */}
      <section className="rounded-3xl border border-white/10 bg-[#171717] p-5 sm:p-6">
        <div className="mb-5 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold">Les participants</h2>
            <p className="mt-1 text-xs text-white/40">
              {players.length}/12 joueurs · {organizers.length}/2 organisateurs
            </p>
          </div>

          <div className="flex items-center gap-2">
            {realtimeConnected && (
              <span className="text-xs text-emerald-400">En direct</span>
            )}
            <Users size={23} className="text-amber-400" />
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          {members.map((member) => (
            <div
              key={member.id}
              className="flex items-center justify-between gap-3 rounded-2xl border border-white/5 bg-white/[0.03] p-4"
            >
              <div className="flex min-w-0 items-center gap-3">
                <img
                  src={`/avatars/${member.avatar_id || 'pere-noel'}.png`}
                  alt={AVATAR_NAMES[member.avatar_id] || 'Avatar'}
                  className="h-12 w-12 rounded-xl object-cover"
                />

                <div className="min-w-0">
                  <p className="truncate font-semibold">
                    {member.nickname}
                  </p>

                  <p className="mt-1 flex items-center gap-1.5 text-xs text-white/40">
                    {member.role === 'organizer' ? (
                      <>
                        <Crown size={13} className="text-amber-400" />
                        Organisateur
                      </>
                    ) : (
                      <>
                        <Users size={13} />
                        Joueur
                      </>
                    )}
                  </p>
                </div>
              </div>

              {member.role === 'organizer' ? (
                <span className="rounded-full bg-amber-400/10 px-3 py-1.5 text-xs font-semibold text-amber-400">
                  Staff
                </span>
              ) : (
                <span
                  className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold ${
                    member.is_ready
                      ? 'bg-emerald-400/10 text-emerald-400'
                      : 'bg-white/5 text-white/40'
                  }`}
                >
                  {member.is_ready ? (
                    <CircleCheck size={13} />
                  ) : (
                    <Clock size={13} />
                  )}
                  {member.is_ready ? 'Prêt' : 'En attente'}
                </span>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Nomination du deuxième organisateur */}
      {canAppointOrganizer && (
        <section className="rounded-3xl border border-amber-400/15 bg-amber-400/5 p-5">
          <div className="mb-4 flex items-center gap-2">
            <UserCog size={21} className="text-amber-400" />
            <h2 className="font-bold">Deuxième organisateur</h2>
          </div>

          <p className="mb-4 text-sm text-white/50">
            Tu peux choisir un joueur pour partager la gestion de la partie.
          </p>

          <div className="flex flex-wrap gap-2">
            {players.map((member) => (
              <button
                key={member.id}
                type="button"
                disabled={actionLoading}
                onClick={() => handleAppoint(member.id)}
                className="rounded-xl border border-amber-400/20 bg-amber-400/10 px-4 py-2.5 text-sm font-semibold text-amber-300 transition hover:bg-amber-400/20 disabled:opacity-50"
              >
                Nommer {member.nickname}
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Bouton prêt joueur */}
      {!isOrganizer && (
        <button
          type="button"
          onClick={handleReady}
          disabled={actionLoading || gameStatus !== 'waiting'}
          className={`flex w-full items-center justify-center gap-2 rounded-2xl px-5 py-4 font-bold transition disabled:opacity-50 ${
            isReady
              ? 'border border-emerald-500/20 bg-emerald-500/10 text-emerald-400'
              : 'bg-gradient-to-r from-amber-500 to-yellow-500 text-black hover:brightness-110'
          }`}
        >
          {actionLoading ? (
            <LoaderCircle size={19} className="animate-spin" />
          ) : (
            <CircleCheck size={19} />
          )}
          {isReady ? 'Je ne suis plus prêt' : 'Je suis prêt !'}
        </button>
      )}

      {/* Lancement organisateur */}
      {isOrganizer && (
        <section className="rounded-3xl border border-white/10 bg-[#171717] p-5 sm:p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-bold">Lancement de la partie</h2>
            <Play size={20} className="text-amber-400" />
          </div>

          <p className="mb-5 text-sm text-white/50">
            {readyCount}/{players.length} joueurs prêts.
            Tu peux lancer la partie à tout moment.
          </p>

          <button
            type="button"
            onClick={handleStart}
            disabled={players.length < 1 || actionLoading}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-500 to-yellow-500 px-5 py-4 font-bold text-black transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {actionLoading ? (
              <LoaderCircle size={19} className="animate-spin" />
            ) : (
              <Play size={19} />
            )}
            Lancer la partie
          </button>
        </section>
      )}

      <button
        type="button"
        onClick={handleLeave}
        disabled={actionLoading}
        className="flex items-center gap-2 text-sm text-white/40 transition hover:text-red-400"
      >
        <LogOut size={16} />
        Quitter la partie
      </button>
    </main>
  )
}
