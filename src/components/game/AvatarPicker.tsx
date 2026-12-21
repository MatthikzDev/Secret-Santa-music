
import { useState } from 'react'
import { Check, X } from 'lucide-react'

const avatars = [
  { id: 'pere-noel', name: 'Père Noël' },
  { id: 'renne', name: 'Renne' },
  { id: 'bonhomme-de-neige', name: 'Bonhomme de neige' },
  { id: 'lutin', name: 'Lutin' },
  { id: 'ours-polaire', name: 'Ours polaire' },
  { id: 'pingouin', name: 'Pingouin' },
  { id: 'bonhomme-en-pain-depices', name: "Bonhomme en pain d'épices" },
  { id: 'husky', name: 'Husky' },
  { id: 'renard', name: 'Renard' },
  { id: 'hibou', name: 'Hibou' },
  { id: 'ecureuil', name: 'Écureuil' },
  { id: 'elan', name: 'Élan' },
]

type AvatarPickerProps = {
  initialAvatar?: string
  onConfirm: (avatarId: string) => void
  onClose: () => void
  loading?: boolean
}

export default function AvatarPicker({
  initialAvatar = 'pere-noel',
  onConfirm,
  onClose,
  loading = false,
}: AvatarPickerProps) {
  const [selected, setSelected] = useState(initialAvatar)

  return (
    <div className="avatar-backdrop">
      <div className="avatar-modal">
        <button
          className="avatar-close"
          onClick={onClose}
          aria-label="Fermer"
          disabled={loading}
        >
          <X size={25} />
        </button>

        <div className="avatar-heading">
          <div className="avatar-brand">
            🎧 SECRET SANTA MUSIC 🎄
          </div>

          <h2>Choisis ton avatar</h2>

          <p>
            Sélectionne le personnage qui te représentera pendant la partie !
          </p>
        </div>

        <div className="avatar-grid">
          {avatars.map((avatar) => (
            <button
              type="button"
              key={avatar.id}
              className={`avatar-option ${
                selected === avatar.id ? 'selected' : ''
              }`}
              onClick={() => setSelected(avatar.id)}
              disabled={loading}
            >
              <img
                src={`/avatars/${avatar.id}.png`}
                alt={avatar.name}
              />

              <span>{avatar.name}</span>

              {selected === avatar.id && (
                <div className="avatar-check">
                  <Check size={18} />
                </div>
              )}
            </button>
          ))}
        </div>

        <button
          className="avatar-confirm"
          onClick={() => onConfirm(selected)}
          disabled={loading}
        >
          <Check size={21} />
          {loading ? 'Enregistrement...' : 'Valider mon avatar'}
        </button>
      </div>
    </div>
  )
}
