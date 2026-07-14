import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../context/AuthContext'

export default function Profile() {
  const { user, profile, setProfile, signOut } = useAuth()
  const navigate = useNavigate()
  const [username, setUsername] = useState(profile?.username ?? '')
  const [bio, setBio] = useState(profile?.bio ?? '')
  const [avatarUrl, setAvatarUrl] = useState(profile?.avatar_url ?? '')
  const [msg, setMsg] = useState(null)
  const [busy, setBusy] = useState(false)

  async function handleSave(e) {
    e.preventDefault()
    setBusy(true)
    setMsg(null)
    const updates = {
      username: username.trim().toLowerCase(),
      bio,
      avatar_url: avatarUrl || null,
    }
    const { data, error } = await supabase
      .from('profiles')
      .update(updates)
      .eq('id', user.id)
      .select()
      .single()
    setBusy(false)
    if (error) return setMsg('Ошибка: ' + error.message)
    setProfile(data)
    setMsg('Сохранено ✓')
  }

  async function handleSignOut() {
    await signOut()
    navigate('/login')
  }

  return (
    <div className="auth-page">
      <form className="auth-card" onSubmit={handleSave}>
        <h1>Профиль</h1>
        <label>Username</label>
        <input value={username} onChange={(e) => setUsername(e.target.value)} required />
        <label>О себе</label>
        <textarea value={bio} onChange={(e) => setBio(e.target.value)} rows={3} />
        <label>URL аватара</label>
        <input value={avatarUrl} onChange={(e) => setAvatarUrl(e.target.value)} />
        {msg && <p className="info">{msg}</p>}
        <button type="submit" disabled={busy}>Сохранить</button>
        <button type="button" className="secondary" onClick={handleSignOut}>
          Выйти из аккаунта
        </button>
        <p><Link to="/">← К чатам</Link></p>
      </form>
    </div>
  )
}
