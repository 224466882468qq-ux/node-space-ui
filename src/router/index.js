import { createRouter, createWebHistory } from 'vue-router'

const routes = [
  { path: '/login', name: 'Login', component: () => import('../components/Login.vue'), meta: { guest: true } },
  { path: '/register', name: 'Register', component: () => import('../components/Register.vue'), meta: { guest: true } },
  { path: '/', name: 'Home', component: () => import('../components/HomeFeed.vue'), meta: { requiresAuth: true } },
  { path: '/space/:id', name: 'Space', component: () => import('../components/UserSpace.vue'), meta: { requiresAuth: true } },
  { path: '/post/:id', name: 'PostDetail', component: () => import('../components/PostDetail.vue'), meta: { requiresAuth: true } },
  { path: '/write', name: 'Write', component: () => import('../components/WritePost.vue'), meta: { requiresAuth: true } },
  { path: '/settings', name: 'Settings', component: () => import('../components/Settings.vue'), meta: { requiresAuth: true } },
  { path: '/messages', name: 'Messages', component: () => import('../components/Messages.vue'), meta: { requiresAuth: true } },
  { path: '/drive', name: 'Drive', component: () => import('../components/Drive.vue'), meta: { requiresAuth: true } },
  { path: '/market', name: 'Market', component: () => import('../components/ComponentMarket.vue'), meta: { requiresAuth: true } },
  { path: '/plugins', name: 'PluginStore', component: () => import('../components/PluginStore.vue'), meta: { requiresAuth: true } },
  { path: '/:pathMatch(.*)*', redirect: '/login' },
]

const router = createRouter({ history: createWebHistory(), routes, scrollBehavior: () => ({ top: 0 }) })

router.beforeEach((to, from, next) => {
  const token = localStorage.getItem('token')

  // 已登录用户访问登录/注册页 → 重定向到首页
  if (to.meta.guest) {
    if (token) return next('/')
    return next()
  }

  // 需要登录的页面 → 没有token就去登录
  if (to.meta.requiresAuth) {
    if (!token) return next('/login')
    return next()
  }

  // 兜底：未知路由去登录
  if (!token) return next('/login')
  next()
})

export default router
