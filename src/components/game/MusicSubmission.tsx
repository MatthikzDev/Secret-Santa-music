
import { useEffect, useState } from 'react'
import {
  Music,
  Headphones,
  Sparkles,
  Save,
  CheckCircle2,
  Link as LinkIcon,
  LoaderCircle,
  Music2,
  Disc3,
  ExternalLink,
  AlertCircle,
} from 'lucide-react'

import {
  getMyMusicSubmissions,
  saveMusicSubmission,
} from '../../services/supabase/gameService'

type MusicSubmissionProps = {
  gameId: string
  nickname: string
}

type Song = {
  title: string
  artist: string
  music_url: string
}

type SupabaseError = {
  message?: string
  details?: string
  hint?: string
  code?: string
}

const emptySongs = (): Song[] => [
  { title: '', artist: '', music_url: '' },
  { title: '', artist: '', music_url: '' },
  { title: '', artist: '', music_url: '' },
]

function getErrorMessage(error: unknown): string {
  if (typeof error === 'string') return error

  if (error instanceof Error) return error.message

  if (error && typeof error === 'object') {
    const err = error as SupabaseError

    const parts = [
      err.message,
      err.details,
      err.hint ? `Conseil : ${err.hint}` : '',
      err.code ? `Code : ${err.code}` : '',
    ].filter(Boolean)

    if (parts.length > 0) return parts.join(' — ')

    try {
      return JSON.stringify(error)
    } catch {
      return 'Erreur inconnue.'
    }
  }

  return 'Erreur inconnue.'
}

function isValidMusicUrl(value: string) {
  try {
    const url = new URL(value.trim())
    const host = url.hostname.toLowerCase()

    return (
      ['http:', 'https:'].includes(url.protocol) &&
      (
        host === 'spotify.com' ||
        host.endsWith('.spotify.com') ||
        host === 'youtube.com' ||
        host.endsWith('.youtube.com') ||
        host === 'youtu.be'
      )
    )
  } catch {
    return false
  }
}

export default function MusicSubmission({
  gameId,
  nickname,
}: MusicSubmissionProps) {
  const [songs, setSongs] = useState<Song[]>(emptySongs())
  const [savedSlots, setSavedSlots] = useState<number[]>([])
  const [savingSlot, setSavingSlot] = useState<number | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  useEffect(() => {
    let active = true

    async function loadSongs() {
      try {
        setLoading(true)
        setError('')

        const data = await getMyMusicSubmissions(gameId)

        if (!active) return

        const updatedSongs = emptySongs()
        const updatedSavedSlots: number[] = []

        for (const submission of data) {
          const index = submission.slot - 1

          if (index >= 0 && index < 3) {
            updatedSongs[index] = {
              title: submission.title,
              artist: submission.artist,
              music_url: submission.music_url,
            }

            updatedSavedSlots.push(submission.slot)
          }
        }

        setSongs(updatedSongs)
        setSavedSlots(updatedSavedSlots)
      } catch (err) {
        console.error('Erreur chargement des musiques :', err)

        if (active) {
          setError(getErrorMessage(err))
        }
      } finally {
        if (active) setLoading(false)
      }
    }

    loadSongs()

    return () => {
      active = false
    }
  }, [gameId])

  function updateSong(
    index: number,
    field: keyof Song,
    value: string
  ) {
    setSongs((previous) =>
      previous.map((song, i) =>
        i === index ? { ...song, [field]: value } : song
      )
    )

    setSavedSlots((previous) =>
      previous.filter((slot) => slot !== index + 1)
    )

    setError('')
    setSuccess('')
  }

  async function handleSave(slot: number) {
    const song = songs[slot - 1]

    if (!song.title.trim()) {
      setError(`Ajoute le titre de ta musique ${slot}.`)
      return
    }

    if (!song.artist.trim()) {
      setError(`Ajoute le nom de l'artiste de la musique ${slot}.`)
      return
    }

    if (!song.music_url.trim()) {
      setError(`Ajoute un lien Spotify ou YouTube pour la musique ${slot}.`)
      return
    }

    if (!isValidMusicUrl(song.music_url)) {
      setError('Le lien doit provenir de Spotify ou YouTube.')
      return
    }

    try {
      setSavingSlot(slot)
      setError('')
      setSuccess('')

      await saveMusicSubmission(
        gameId,
        slot,
        song.title.trim(),
        song.artist.trim(),
        song.music_url.trim()
      )

      setSavedSlots((previous) =>
        previous.includes(slot)
          ? previous
          : [...previous, slot]
      )

      setSuccess(`Ta musique ${slot} a bien été enregistrée !`)
    } catch (err) {
      console.error('ERREUR SUPABASE COMPLÈTE :', err)
      setError(getErrorMessage(err))
    } finally {
      setSavingSlot(null)
    }
  }

  const savedCount = savedSlots.length
  const progress = (savedCount / 3) * 100

  if (loading) {
    return (
      <div className="min-h-[400px] flex flex-col items-center justify-center gap-4 text-white">
        <LoaderCircle size={34} className="animate-spin text-amber-400" />
        <p className="text-sm text-white/60">
          Préparation de ton espace musical...
        </p>
      </div>
    )
  }

  return (
    <main className="mx-auto w-full max-w-4xl space-y-7 pb-10 text-white">

      {/* HEADER */}
      <header className="relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-[#20201d] via-[#151515] to-[#251515] p-6 sm:p-8">
        <div className="pointer-events-none absolute -right-12 -top-16 h-56 w-56 rounded-full bg-amber-500/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-20 -left-12 h-52 w-52 rounded-full bg-red-500/10 blur-3xl" />

        <div className="relative z-10">
          <div className="mb-5 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.25em] text-amber-400">
            <Sparkles size={15} />
            Secret Santa Music
          </div>

          <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-center">
            <div>
              <h1 className="text-3xl font-black tracking-tight sm:text-4xl">
                Ta sélection musicale
              </h1>

              <p className="mt-3 max-w-lg text-sm leading-6 text-white/60">
                Salut {nickname} ! Choisis les morceaux qui te représentent.
                Les autres joueurs devront découvrir qui se cache derrière chaque titre.
              </p>
            </div>

            <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl border border-amber-400/20 bg-amber-400/10">
              <Headphones size={38} className="text-amber-400" />
            </div>
          </div>

          {/* PROGRESSION */}
          <div className="mt-8 rounded-2xl border border-white/10 bg-black/20 p-4">
            <div className="mb-3 flex items-center justify-between gap-3">
              <span className="text-sm font-semibold text-white/80">
                Ta progression
              </span>

              <span className="text-sm font-bold text-amber-400">
                {savedCount}/3 musiques
              </span>
            </div>

            <div className="h-2 overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full bg-gradient-to-r from-amber-500 to-yellow-300 transition-all duration-500"
                style={{ width: `${progress}%` }}
              />
            </div>

            <p className="mt-3 text-xs text-white/40">
              Tu peux enregistrer tes musiques une par une.
            </p>
          </div>
        </div>
      </header>

      {/* FEEDBACK ERREUR */}
      {error && (
        <div className="flex gap-3 rounded-2xl border border-red-500/30 bg-red-500/10 p-4">
          <AlertCircle className="mt-0.5 shrink-0 text-red-400" size={20} />

          <div className="min-w-0">
            <p className="font-semibold text-red-300">
              Impossible d'enregistrer
            </p>

            <p className="mt-1 break-words text-sm leading-6 text-red-200/80">
              {error}
            </p>
          </div>
        </div>
      )}

      {/* FEEDBACK SUCCÈS */}
      {success && (
        <div className="flex items-center gap-3 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4">
          <CheckCircle2 className="shrink-0 text-emerald-400" size={21} />

          <p className="text-sm font-medium text-emerald-300">
            {success}
          </p>
        </div>
      )}

      {/* INTRODUCTION */}
      <div className="flex items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold">
            Tes trois morceaux
          </h2>
          <p className="mt-1 text-sm text-white/45">
            Renseigne les informations de chaque musique.
          </p>
        </div>

        <div className="hidden h-11 w-11 items-center justify-center rounded-xl bg-white/5 sm:flex">
          <Disc3 size={22} className="text-amber-400" />
        </div>
      </div>

      {/* CARTES MUSIQUES */}
      <div className="space-y-5">
        {songs.map((song, index) => {
          const slot = index + 1
          const isSaved = savedSlots.includes(slot)
          const isSaving = savingSlot === slot

          return (
            <section
              key={slot}
              className={`overflow-hidden rounded-3xl border transition-colors ${
                isSaved
                  ? 'border-emerald-500/25 bg-[#171c19]'
                  : 'border-white/10 bg-[#171717]'
              }`}
            >
              <div className="flex items-center justify-between border-b border-white/5 px-5 py-4 sm:px-6">
                <div className="flex items-center gap-4">
                  <div className={`flex h-12 w-12 items-center justify-center rounded-2xl ${
                    isSaved
                      ? 'bg-emerald-500/10 text-emerald-400'
                      : 'bg-amber-400/10 text-amber-400'
                  }`}>
                    <Music2 size={23} />
                  </div>

                  <div>
                    <p className="font-bold">
                      Musique {slot}
                    </p>
                    <p className="mt-1 text-xs text-white/40">
                      {isSaved ? 'Enregistrée' : 'En attente de sélection'}
                    </p>
                  </div>
                </div>

                {isSaved ? (
                  <span className="flex items-center gap-1.5 rounded-full border border-emerald-400/20 bg-emerald-400/10 px-3 py-1.5 text-xs font-semibold text-emerald-400">
                    <CheckCircle2 size={14} />
                    Enregistrée
                  </span>
                ) : (
                  <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs text-white/40">
                    À compléter
                  </span>
                )}
              </div>

              <div className="space-y-5 p-5 sm:p-6">

                {/* TITRE */}
                <div>
                  <label
                    htmlFor={`title-${slot}`}
                    className="mb-2 block text-sm font-semibold text-white/75"
                  >
                    Titre du morceau
                  </label>

                  <div className="relative">
                    <Music
                      size={17}
                      className="absolute left-4 top-1/2 -translate-y-1/2 text-white/30"
                    />

                    <input
                      id={`title-${slot}`}
                      type="text"
                      maxLength={120}
                      value={song.title}
                      onChange={(event) =>
                        updateSong(slot - 1, 'title', event.target.value)
                      }
                      placeholder="Ex : Au DD"
                      className="w-full rounded-xl border border-white/10 bg-black/25 py-3.5 pl-11 pr-4 text-sm text-white outline-none transition placeholder:text-white/25 focus:border-amber-400/60 focus:ring-2 focus:ring-amber-400/10"
                    />
                  </div>
                </div>

                {/* ARTISTE */}
                <div>
                  <label
                    htmlFor={`artist-${slot}`}
                    className="mb-2 block text-sm font-semibold text-white/75"
                  >
                    Artiste
                  </label>

                  <input
                    id={`artist-${slot}`}
                    type="text"
                    maxLength={100}
                    value={song.artist}
                    onChange={(event) =>
                      updateSong(slot - 1, 'artist', event.target.value)
                    }
                    placeholder="Ex : PNL"
                    className="w-full rounded-xl border border-white/10 bg-black/25 px-4 py-3.5 text-sm text-white outline-none transition placeholder:text-white/25 focus:border-amber-400/60 focus:ring-2 focus:ring-amber-400/10"
                  />
                </div>

                {/* LIEN */}
                <div>
                  <label
                    htmlFor={`url-${slot}`}
                    className="mb-2 block text-sm font-semibold text-white/75"
                  >
                    Lien de la musique
                  </label>

                  <div className="relative">
                    <LinkIcon
                      size={17}
                      className="absolute left-4 top-1/2 -translate-y-1/2 text-white/30"
                    />

                    <input
                      id={`url-${slot}`}
                      type="url"
                      maxLength={500}
                      value={song.music_url}
                      onChange={(event) =>
                        updateSong(
                          slot - 1,
                          'music_url',
                          event.target.value
                        )
                      }
                      placeholder="Colle ton lien Spotify ou YouTube"
                      className="w-full rounded-xl border border-white/10 bg-black/25 py-3.5 pl-11 pr-4 text-sm text-white outline-none transition placeholder:text-white/25 focus:border-amber-400/60 focus:ring-2 focus:ring-amber-400/10"
                    />
                  </div>

                  <p className="mt-2 flex items-center gap-2 text-xs text-white/35">
                    <ExternalLink size={13} />
                    Spotify et YouTube sont acceptés.
                  </p>
                </div>

                {/* ENREGISTREMENT */}
                <button
                  type="button"
                  disabled={savingSlot !== null}
                  onClick={() => handleSave(slot)}
                  className={`flex w-full items-center justify-center gap-2 rounded-xl px-5 py-3.5 text-sm font-bold transition-all disabled:cursor-not-allowed disabled:opacity-50 ${
                    isSaved
                      ? 'border border-emerald-500/20 bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/15'
                      : 'bg-gradient-to-r from-amber-500 to-yellow-500 text-black shadow-lg shadow-amber-900/10 hover:brightness-110'
                  }`}
                >
                  {isSaving ? (
                    <>
                      <LoaderCircle size={18} className="animate-spin" />
                      Enregistrement...
                    </>
                  ) : isSaved ? (
                    <>
                      <CheckCircle2 size={18} />
                      Mettre à jour cette musique
                    </>
                  ) : (
                    <>
                      <Save size={18} />
                      Enregistrer cette musique
                    </>
                  )}
                </button>
              </div>
            </section>
          )
        })}
      </div>

      {/* NOTE */}
      <div className="rounded-2xl border border-white/5 bg-white/[0.03] p-4">
        <div className="flex gap-3">
          <Sparkles size={19} className="mt-0.5 shrink-0 text-amber-400" />

          <p className="text-xs leading-6 text-white/45">
            Tes choix restent privés. Les autres joueurs ne doivent pas
            découvrir tes musiques avant les révélations de la partie.
          </p>
        </div>
      </div>
    </main>
  )
}
