import { defineStore } from 'pinia'
import { ref, computed } from 'vue'

function safeParse(v) { try { return JSON.parse(v) } catch { return null } }

export const useAuthStore = defineStore('auth', () => {
  const token = ref(localStorage.getItem('token') || '')
  const user = ref(safeParse(localStorage.getItem('user') || 'null'))

  const isLoggedIn = computed(() => !!token.value)
  const userId = computed(() => user.value?.id)
  const userName = computed(() => user.value?.nickname || user.value?.username || '?')

  function setAuth(t, u) {
    token.value = t; user.value = u
    localStorage.setItem('token', t)
    localStorage.setItem('user', JSON.stringify(u))
  }

  function updateUser(updates) {
    user.value = { ...user.value, ...updates }
    localStorage.setItem('user', JSON.stringify(user.value))
  }

  function logout() {
    token.value = ''; user.value = null
    localStorage.removeItem('token'); localStorage.removeItem('user')
  }

  return { token, user, isLoggedIn, userId, userName, setAuth, updateUser, logout }
})
