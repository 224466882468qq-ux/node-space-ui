import axios from 'axios'

const api = axios.create({ baseURL: '/api', timeout: 15000 })

api.interceptors.request.use(config => {
  const token = localStorage.getItem('token')
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

let redirecting = false
api.interceptors.response.use(
  response => response.data,
  error => {
    if (error.response?.status === 401) {
      localStorage.removeItem('token')
      localStorage.removeItem('user')
      const path = window.location.pathname
      if (!redirecting && path !== '/login' && path !== '/register') {
        redirecting = true
        setTimeout(() => { redirecting = false }, 3000)
        window.location.href = '/login'
      }
    }
    return Promise.reject(error)
  }
)

export default api
