
import { supabase } from './client'

export async function testConnection() {
  const { data, error } = await supabase
    .from('games')
    .select('id')
    .limit(1)

  if (error) {
    console.error('Erreur Supabase :', error)
    return
  }

  console.log('Connexion Supabase réussie !', data)
}
