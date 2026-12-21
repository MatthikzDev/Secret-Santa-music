
import { supabase } from './client'

// ============================================
// AUTHENTIFICATION DE TEST
// ============================================

export async function signInWithEmail(
  email: string,
  password: string
) {
  const { data, error } =
    await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    })

  if (error) throw error

  return data.user
}

export async function signOutUser() {
  const { error } = await supabase.auth.signOut()

  if (error) throw error
}

export async function getCurrentUser() {
  const { data, error } = await supabase.auth.getUser()

  if (error) throw error

  return data.user
}

// ============================================
// SESSION ANONYME
// ============================================

async function ensureAnonymousSession() {
  const { data: sessionData, error: sessionError } =
    await supabase.auth.getSession()

  if (sessionError) throw sessionError

  if (sessionData.session) {
    return sessionData.session.user
  }

  const { data, error } =
    await supabase.auth.signInAnonymously()

  if (error) throw error

  if (!data.user) {
    throw new Error('Impossible de créer une session joueur.')
  }

  return data.user
}

// ============================================
// CRÉER UNE PARTIE
// ============================================

export async function createGame(nickname: string) {
  await ensureAnonymousSession()

  const { data, error } = await supabase.rpc('create_game', {
    p_nickname: nickname.trim(),
  })

  if (error) throw error

  return data
}

// ============================================
// REJOINDRE UNE PARTIE
// ============================================

export async function joinGame(code: string, nickname: string) {
  await ensureAnonymousSession()

  const { data, error } = await supabase.rpc('join_game', {
    p_code: code.trim().toUpperCase(),
    p_nickname: nickname.trim(),
  })

  if (error) throw error

  return data
}

// ============================================
// RÉCUPÉRER MA PARTIE ACTIVE
// ============================================

export async function getMyActiveGame() {
  const { data: sessionData, error: sessionError } =
    await supabase.auth.getSession()

  if (sessionError) throw sessionError

  const user = sessionData.session?.user

  if (!user) return null

  const { data, error } = await supabase
    .from('game_members')
    .select(`
      game_id,
      nickname,
      role,
      avatar_id,
      games (
        invite_code,
        status
      )
    `)
    .eq('user_id', user.id)
    .order('joined_at', { ascending: false })
    .limit(1)
    .maybeSingle()

  if (error) throw error

  if (!data || !data.games) return null

  const gameData = Array.isArray(data.games)
    ? data.games[0]
    : data.games

  if (!gameData) return null

  return {
    success: true,
    game_id: data.game_id,
    invite_code: gameData.invite_code,
    nickname: data.nickname,
    role: data.role as 'organizer' | 'player',
    avatar_id: data.avatar_id,
    status: gameData.status,
  }
}

// ============================================
// CHANGER SON AVATAR
// ============================================

export async function setMyAvatar(
  gameId: string,
  avatarId: string
) {
  const { data, error } = await supabase.rpc('set_my_avatar', {
    p_game_id: gameId,
    p_avatar_id: avatarId,
  })

  if (error) throw error

  return data
}

// ============================================
// QUITTER UNE PARTIE
// ============================================

export async function leaveGame(gameId: string) {
  const { data, error } = await supabase.rpc('leave_game', {
    p_game_id: gameId,
  })

  if (error) throw error

  return data
}

// ============================================
// MODIFIER SON STATUT PRÊT
// ============================================

export async function setMyReady(
  gameId: string,
  ready: boolean
) {
  const { data, error } = await supabase.rpc('set_my_ready', {
    p_game_id: gameId,
    p_ready: ready,
  })

  if (error) throw error

  return data
}

// ============================================
// NOMMER LE DEUXIÈME ORGANISATEUR
// ============================================

export async function appointSecondOrganizer(
  gameId: string,
  memberId: string
) {
  const { data, error } = await supabase.rpc(
    'appoint_second_organizer',
    {
      p_game_id: gameId,
      p_member_id: memberId,
    }
  )

  if (error) throw error

  return data
}

// ============================================
// LANCER LA PARTIE
// ============================================

export async function startGame(gameId: string) {
  console.log('🚀 Tentative de lancement')
  console.log('Game ID :', gameId)

  const { data, error } = await supabase.rpc('start_game', {
    p_game_id: gameId,
  })

  console.log('Réponse Supabase :', data)
  console.log('Erreur Supabase :', error)

  if (error) throw new Error(error.message)

  if (!data?.success) {
    throw new Error(
      data?.message || 'Le lancement a échoué.'
    )
  }

  console.log('✅ Partie lancée avec succès !')

  return data
}

// ============================================
// RÉCUPÉRER MES MUSIQUES
// ============================================

export async function getMyMusicSubmissions(gameId: string) {
  const { data: sessionData, error: sessionError } =
    await supabase.auth.getSession()

  if (sessionError) throw sessionError

  const user = sessionData.session?.user

  if (!user) {
    throw new Error('Session joueur introuvable.')
  }

  const { data, error } = await supabase
    .from('music_submissions')
    .select(`
      id,
      game_id,
      user_id,
      slot,
      title,
      artist,
      music_url,
      created_at,
      updated_at
    `)
    .eq('game_id', gameId)
    .eq('user_id', user.id)
    .order('slot', { ascending: true })

  if (error) throw error

  return data || []
}

// ============================================
// ENREGISTRER UNE MUSIQUE
// ============================================

export async function saveMusicSubmission(
  gameId: string,
  slot: number,
  title: string,
  artist: string,
  musicUrl: string
) {
  const { data, error } = await supabase.rpc(
    'save_music_submission',
    {
      p_game_id: gameId,
      p_slot: slot,
      p_title: title.trim(),
      p_artist: artist.trim(),
      p_music_url: musicUrl.trim(),
    }
  )

  if (error) throw error

  return data
}

// ============================================
// CLÔTURER LES DÉPÔTS MUSICAUX
// ============================================

export async function closeSubmissions(gameId: string) {
  const { data, error } = await supabase.rpc(
    'close_submissions',
    {
      p_game_id: gameId,
    }
  )

  if (error) {
    throw new Error(error.message)
  }

  if (!data?.success) {
    throw new Error(
      data?.message || 'Impossible de clôturer les dépôts.'
    )
  }

  return data
}

// ============================================
// PRÉPARER LES MANCHES
// ============================================

export async function prepareGameRounds(gameId: string) {
  const { data, error } = await supabase.rpc(
    'prepare_game_rounds',
    {
      p_game_id: gameId,
    }
  )

  if (error) {
    throw new Error(error.message)
  }

  if (!data?.success) {
    throw new Error(
      data?.message || 'Impossible de préparer les manches.'
    )
  }

  return data
}

// ============================================
// LANCER LA PROCHAINE MANCHE
// ============================================

export async function startNextRound(gameId: string) {
  const { data, error } = await supabase.rpc(
    'start_next_round',
    {
      p_game_id: gameId,
    }
  )

  if (error) {
    throw new Error(error.message)
  }

  if (!data?.success) {
    throw new Error(
      data?.message || 'Impossible de lancer la prochaine manche.'
    )
  }

  return data
}

// ============================================
// RÉCUPÉRER LA MANCHE EN COURS
// ============================================

export async function getCurrentRound(gameId: string) {
  const { data, error } = await supabase.rpc(
    'get_current_round',
    {
      p_game_id: gameId,
    }
  )

  if (error) {
    throw new Error(error.message)
  }

  if (!data?.success) {
    return null
  }

  return data
}

// ============================================
// SYNCHRONISATION DE LA LECTURE
// ============================================

export type PlaybackAction =
  | 'play'
  | 'pause'
  | 'resume'
  | 'replay'
  | 'stop'

export async function setRoundPlayback(
  gameId: string,
  action: PlaybackAction
) {
  const { data, error } = await supabase.rpc(
    'set_round_playback',
    {
      p_game_id: gameId,
      p_action: action,
    }
  )

  if (error) {
    throw new Error(error.message)
  }

  if (!data?.success) {
    throw new Error(
      data?.message || 'Impossible de modifier la lecture.'
    )
  }

  return data
}

// Vérifier et synchroniser la fin des 30 secondes.
export async function syncRoundPlayback(gameId: string) {
  const { data, error } = await supabase.rpc(
    'sync_round_playback',
    {
      p_game_id: gameId,
    }
  )

  if (error) {
    throw new Error(error.message)
  }

  return data
}

// ============================================
// RÉCUPÉRER LA MANCHE POUR L'ORGANISATEUR
// ============================================

export async function getCurrentRoundForOrganizer(
  gameId: string
) {
  const { data, error } = await supabase.rpc(
    'get_current_round_for_organizer',
    {
      p_game_id: gameId,
    }
  )

  if (error) {
    throw new Error(error.message)
  }

  if (!data?.success) {
    throw new Error(
      data?.message || 'Impossible de récupérer la manche.'
    )
  }

  return data.round
}

// ============================================
// TYPES DU SYSTÈME DE VOTES
// ============================================

export type RoundPlayer = {
  user_id: string
  nickname: string
  role: 'player' | 'organizer'
}

export type RoundVoteStatus = {
  success: boolean
  total_votes: number
  received_votes: number
  all_votes_received: boolean
}

export type RoundRevealResult = {
  success: boolean
  owner_user_id: string
  owner_nickname: string
  message: string
}

export type MyRoundVote = {
  success: boolean
  has_voted: boolean
  voted_user_id: string | null
  is_owner: boolean
}

// ============================================
// RÉCUPÉRER LES PARTICIPANTS
// ============================================

export async function getRoundPlayers(gameId: string) {
  const { data, error } = await supabase
    .from('game_members')
    .select('user_id, nickname, role')
    .eq('game_id', gameId)
    .eq('role', 'player')
    .order('nickname', { ascending: true })

  if (error) {
    throw new Error(error.message)
  }

  return (data || []) as RoundPlayer[]
}

// ============================================
// VÉRIFIER SI JE SUIS PROPRIÉTAIRE
// ============================================

export async function getMyRoundSecret(roundId: string) {
  const { data, error } = await supabase.rpc(
    'get_my_round_secret',
    {
      p_round_id: roundId,
    }
  )

  if (error) {
    throw new Error(error.message)
  }

  if (!data?.success) {
    throw new Error(
      data?.message || 'Impossible de vérifier cette manche.'
    )
  }

  return Boolean(data.is_owner)
}

// ============================================
// ENREGISTRER UN VOTE
// ============================================

export async function submitRoundVote(
  roundId: string,
  votedUserId: string
) {
  const { data, error } = await supabase.rpc(
    'submit_round_vote',
    {
      p_round_id: roundId,
      p_voted_user_id: votedUserId,
    }
  )

  if (error) {
    throw new Error(error.message)
  }

  if (!data?.success) {
    throw new Error(
      data?.message || 'Impossible d’enregistrer ton vote.'
    )
  }

  return data
}

// ============================================
// RÉCUPÉRER LE COMPTEUR DES VOTES
// ORGANISATEUR UNIQUEMENT
// ============================================

export async function getRoundVoteStatus(roundId: string) {
  const { data, error } = await supabase.rpc(
    'get_round_vote_status',
    {
      p_round_id: roundId,
    }
  )

  if (error) {
    throw new Error(error.message)
  }

  if (!data?.success) {
    throw new Error(
      data?.message || 'Impossible de récupérer les votes.'
    )
  }

  return data as RoundVoteStatus
}

// ============================================
// OUVRIR LES VOTES
// ORGANISATEUR UNIQUEMENT
// ============================================

export async function openRoundVoting(roundId: string) {
  const { data, error } = await supabase.rpc(
    'open_round_voting',
    {
      p_round_id: roundId,
    }
  )

  if (error) {
    throw new Error(error.message)
  }

  if (!data?.success) {
    throw new Error(
      data?.message || 'Impossible d’ouvrir les votes.'
    )
  }

  return data
}

// ============================================
// RÉVÉLER LE PROPRIÉTAIRE
// ORGANISATEUR UNIQUEMENT
// ============================================

export async function revealRoundResults(roundId: string) {
  const { data, error } = await supabase.rpc(
    'reveal_round_results',
    {
      p_round_id: roundId,
    }
  )

  if (error) {
    throw new Error(error.message)
  }

  if (!data?.success) {
    throw new Error(
      data?.message || 'Impossible de révéler le résultat.'
    )
  }

  return data as RoundRevealResult
}

// ============================================
// RÉCUPÉRER MON VOTE
// ============================================

export async function getMyRoundVote(roundId: string) {
  const { data, error } = await supabase.rpc(
    'get_my_round_vote',
    {
      p_round_id: roundId,
    }
  )

  if (error) {
    throw new Error(error.message)
  }

  if (!data?.success) {
    throw new Error(
      'Impossible de récupérer ton vote.'
    )
  }

  return data as MyRoundVote
}

// ============================================
// RÉCUPÉRER LA RÉVÉLATION
// ============================================

export async function getRoundReveal(roundId: string) {
  const { data, error } = await supabase.rpc(
    'get_round_reveal',
    {
      p_round_id: roundId,
    }
  )

  if (error) {
    throw new Error(error.message)
  }

  if (!data?.success) {
    throw new Error(
      'Impossible de récupérer la révélation.'
    )
  }

  return data as {
    success: boolean
    owner_user_id: string
    owner_nickname: string
  }
}

// ============================================
// RÉSULTAT INDIVIDUEL ET SCORE APRÈS RÉVÉLATION
// ============================================

export type MyRoundResult = {
  success: boolean
  is_owner: boolean
  has_voted: boolean
  is_correct: boolean
  points_awarded: number
  response_rank: number | null
  is_first_wrong: boolean
  total_points: number
}

/**
 * Récupère uniquement le résultat du joueur connecté pour une manche révélée.
 * La sécurité et les autorisations sont contrôlées par la fonction SQL RPC.
 */
export async function getMyRoundResult(
  roundId: string
): Promise<MyRoundResult> {
  const { data, error } = await supabase.rpc(
    'get_my_round_result',
    {
      p_round_id: roundId,
    }
  )

  if (error) {
    throw new Error(error.message)
  }

  if (!data?.success) {
    throw new Error(
      data?.message || 'Impossible de récupérer ton résultat.'
    )
  }

  return data as MyRoundResult
}
