<template>
  <div class="app" :style="wallpaperStyle">
    <template v-if="route.name === 'Login' || route.name === 'Register'">
      <router-view />
    </template>
    <template v-else>
      <!-- LEFT SIDEBAR -->
      <aside class="sidebar">
        <!-- User Card -->
        <div class="side-user-card" v-if="authStore.isLoggedIn">
          <div class="side-avatar-wrap" @click="sideAvatarInput?.click()" title="点击更换头像">
            <div class="side-avatar">
              <img v-if="authStore.user?.avatar" :src="authStore.user.avatar" />
              <span v-else class="side-avatar-text">{{ authStore.userName[0] }}</span>
            </div>
            <div class="side-avatar-edit">📷</div>
            <input ref="sideAvatarInput" type="file" accept="image/*" hidden @change="onSideAvatarChange" />
          </div>
          <router-link :to="'/space/' + authStore.userId" class="side-name">{{ authStore.userName }}</router-link>
          <p class="side-bio">{{ authStore.user?.bio || '编辑个性签名' }}</p>
          <div class="side-stats">
            <router-link :to="'/space/' + authStore.userId" class="side-stat"><strong>{{ myPostCount }}</strong><span>动态</span></router-link>
            <router-link :to="'/space/' + authStore.userId" class="side-stat"><strong>{{ myFollowerCount }}</strong><span>粉丝</span></router-link>
            <router-link :to="'/space/' + authStore.userId" class="side-stat"><strong>{{ myFollowingCount }}</strong><span>关注</span></router-link>
          </div>
        </div>
        <!-- Guest Card -->
        <div class="side-guest-card" v-else>
          <div class="guest-avatar">🌸</div>
          <p class="guest-text">登录后查看更多</p>
          <div class="guest-btns">
            <router-link to="/login" class="guest-btn primary">登录</router-link>
            <router-link to="/register" class="guest-btn">注册</router-link>
          </div>
        </div>

        <!-- Navigation -->
        <nav class="side-nav">
          <router-link to="/" class="side-nav-item" exact-active-class="active">
            <span class="nav-icon">🏠</span>首页动态
          </router-link>
          <router-link :to="authStore.isLoggedIn ? '/space/' + authStore.userId : '/login'" class="side-nav-item" active-class="active">
            <span class="nav-icon">👤</span>我的空间
          </router-link>
          <router-link to="/write" class="side-nav-item" active-class="active" v-if="authStore.isLoggedIn">
            <span class="nav-icon">✏️</span>写说说/日志
          </router-link>
          <router-link to="/messages" class="side-nav-item" active-class="active" v-if="authStore.isLoggedIn">
            <span class="nav-icon">💬</span>消息中心
          </router-link>
        </nav>

        <!-- 功能 -->
        <div class="side-section" v-if="authStore.isLoggedIn">
          <div class="side-section-title">功能</div>
          <router-link to="/drive" class="side-nav-item">
            <span class="nav-icon">📁</span>共享网盘
          </router-link>
          <router-link to="/plugins" class="side-nav-item" active-class="active">
            <span class="nav-icon">🧩</span>插件市场
          </router-link>
          <router-link to="/settings" class="side-nav-item">
            <span class="nav-icon">⚙️</span>个人设置
          </router-link>
        </div>

        <!-- Quick Actions -->
        <div class="side-actions" v-if="authStore.isLoggedIn">
          <router-link to="/write?type=moment" class="action-btn moment-btn">📝 发说说</router-link>
          <router-link to="/write?type=article" class="action-btn article-btn">📄 写日志</router-link>
        </div>

        <!-- Hot Topics (mini) -->
        <div class="side-hot" v-if="hotPosts.length">
          <h4 class="side-title">🔥 热门推荐</h4>
          <div class="hot-item" v-for="p in hotPosts.slice(0, 5)" :key="p.id" @click="$router.push('/post/' + p.id)">
            <span class="hot-user">{{ p.user.nickname || p.user.username }}</span>
            <span class="hot-text">{{ p.content.slice(0, 20) }}...</span>
          </div>
        </div>

        <!-- Footer -->
        <div class="side-footer">
          <span>🌸 节点空间</span>
          <a href="#" @click.prevent="$router.push('/settings')" v-if="authStore.isLoggedIn">设置</a>
          <a href="#" @click.prevent="handleLogout" v-if="authStore.isLoggedIn">退出</a>
        </div>
      </aside>

      <!-- MAIN CONTENT -->
      <div class="main-wrapper">
        <main class="main-content">
          <router-view />
        </main>
      </div>

      <!-- RIGHT PANEL (desktop only) -->
      <aside class="right-panel">
        <!-- Search -->
        <div class="panel-search">
          <input v-model="searchKey" placeholder="搜索用户..." @keyup.enter="searchUser" />
          <button @click="searchUser">🔍</button>
        </div>

        <!-- 我的好友 + AI -->
        <div class="panel-card" v-if="authStore.isLoggedIn">
          <h4 class="panel-title">👥 我的好友</h4>
          <!-- AI入口置顶在好友列表内 -->
          <div class="user-row ai-inline" @click="showAI = true" style="cursor:pointer">
            <div class="user-row-avatar ai-avatar-sm">🤖</div>
            <span class="user-row-name" style="color:#667eea;font-weight:500">AI 智能助手</span>
            <span class="ai-badge-sm">GLM-4</span>
          </div>
          <div class="user-row" v-for="u in mutualUsers.slice(0, 4)" :key="u.id" @click="openChat(u)" style="cursor:pointer">
            <router-link :to="'/space/' + u.id" class="user-row-avatar" @click.stop>
              <img v-if="u.avatar" :src="u.avatar" />
              <span v-else>{{ (u.nickname || u.username)[0] }}</span>
            </router-link>
            <router-link :to="'/space/' + u.id" class="user-row-name" @click.stop>{{ u.nickname || u.username }}</router-link>
            <span class="chat-hint">💬</span>
          </div>
        </div>

        <!-- Installed Plugin Widgets (drag reorder) -->
        <div class="panel-plugins" v-if="orderedPlugins.length && authStore.isLoggedIn">
          <h4 class="panel-title" style="padding:0 4px 8px">🧩 我的插件 <router-link to="/plugins" class="panel-manage">管理</router-link></h4>
          <div
            v-for="(key, idx) in orderedPlugins" :key="key"
            class="plugin-drag-item"
            :class="{ dragging: dragIdx === idx, over: dragOverIdx === idx }"
            draggable="true"
            @dragstart="onDragStart(idx)"
            @dragover.prevent="onDragOver(idx)"
            @dragend="onDragEnd"
          >
            <span class="drag-handle">⠿</span>
            <PluginWidgets :keys="[key]" :userId="authStore.userId" @manage="openPluginManager" />
          </div>
        </div>

        <!-- Tips -->
        <div class="panel-card tips-card" v-if="!myPlugins.length || !authStore.isLoggedIn">
          <h4>💡 小贴士</h4>
          <p>上传好看的封面图，让你的空间更有吸引力 ✨</p>
          <p>去<a href="#" @click.prevent="$router.push('/plugins')" style="color:#ff6b81">插件市场</a>装几个小工具吧</p>
        </div>
      </aside>

    </template>
    <!-- Plugin Manager Modal -->
    <PluginManager v-if="managingPlugin" :pluginKey="managingPlugin" :userId="authStore.userId" @close="managingPlugin = null" @saved="managingPlugin = null" />
    <!-- Chat Panel -->
    <ChatPanel :target="chatTarget" :contacts="allContacts" @close="chatTarget = null" @switch="switchChat" />
    <!-- AI Chat -->
    <AIChat v-if="showAI" @close="showAI = false" />
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted, watch, provide } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuthStore } from './stores/auth'
import api from './utils/api'
import PluginWidgets from './components/PluginWidgets.vue'
import PluginManager from './components/PluginManager.vue'
import ChatPanel from './components/ChatPanel.vue'
import AIChat from './components/AIChat.vue'
import { ElMessage } from 'element-plus'

const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()

// 访问他人空间时使用对方的背景（由 UserSpace 组件设置，避免重复请求）
const spaceOwnerWallpaper = ref(null)
provide('setSpaceWallpaper', (wallpaper) => {
  spaceOwnerWallpaper.value = wallpaper || null
})

const wallpaperStyle = computed(() => {
  const wp = spaceOwnerWallpaper.value || authStore.user?.wallpaper
  if (!wp) return {}
  // wallpaper_opacity 值越大背景越明显（遮罩越透明）
  const overlayOpacity = 1 - (authStore.user?.wallpaper_opacity ?? 75) / 100
  return {
    backgroundImage: `url(${wp})`,
    backgroundSize: 'cover',
    backgroundPosition: 'center',
    backgroundAttachment: 'fixed',
    backgroundRepeat: 'no-repeat',
    '--wp-overlay-opacity': Math.max(0, Math.min(1, overlayOpacity)).toFixed(2)
  }
})

const sideAvatarInput = ref(null)
const searchKey = ref('')
const hotPosts = ref([])
const mutualUsers = ref([])
const myFollowing = ref([])
const myPlugins = ref([])
const pluginOrder = ref([])
const allPluginsMeta = ref({})
const dragIdx = ref(-1)
const dragOverIdx = ref(-1)

const hiddenPlugins = ref(JSON.parse(localStorage.getItem('hidden_plugins') || '[]'))
function onPluginsChanged() {
  hiddenPlugins.value = JSON.parse(localStorage.getItem('hidden_plugins') || '[]')
}

// 加载云端插件布局
async function loadPluginLayout() {
  try {
    const data = await api.get(`/plugins/user/${authStore.userId}/data/layout`)
    if (data) {
      if (data.hidden) { hiddenPlugins.value = data.hidden; localStorage.setItem('hidden_plugins', JSON.stringify(data.hidden)) }
      if (data.order) { pluginOrder.value = data.order; localStorage.setItem(`plugin_order_${authStore.userId}`, JSON.stringify(data.order)) }
    }
  } catch {}
}

// 云端保存插件布局
async function savePluginLayoutCloud() {
  try {
    await api.put(`/plugins/user/${authStore.userId}/data/layout`, {
      data: { hidden: hiddenPlugins.value, order: pluginOrder.value }
    })
  } catch {}
}
const orderedPlugins = computed(() => {
  const ordered = [...myPlugins.value].filter(k => !hiddenPlugins.value.includes(k))
  if (pluginOrder.value.length) {
    ordered.sort((a, b) => {
      const ai = pluginOrder.value.indexOf(a), bi = pluginOrder.value.indexOf(b)
      if (ai === -1) return 1; if (bi === -1) return -1; return ai - bi
    })
  }
  return ordered
})
const managingPlugin = ref(null)
const chatTarget = ref(null)
const showAI = ref(false)
const unreadByUser = ref({})

// 聚合所有联系人（好友 + 关注去重），按最新消息时间排序
const contactsLastTime = ref({})
const allContacts = computed(() => {
  const map = {}
  mutualUsers.value.forEach(u => { map[u.id] = u })
  myFollowing.value.forEach(u => { if (!map[u.id]) map[u.id] = u })
  const pins = JSON.parse(localStorage.getItem(`chat_pins_${authStore.userId}`) || '[]')
  return Object.values(map).map(u => ({
    ...u,
    _unread: !!unreadByUser.value[u.id],
    _pinned: pins.includes(u.id),
    _lastTime: contactsLastTime.value[u.id] || 0
  })).sort((a, b) => {
    if (a._pinned !== b._pinned) return a._pinned ? -1 : 1
    return (b._lastTime || 0) - (a._lastTime || 0)
  })
})

function openChat(u) { chatTarget.value = u }
function switchChat(u) { chatTarget.value = u }

// 加载未读 + 最后消息时间
async function loadUnread() {
  if (!authStore.isLoggedIn) return
  try {
    const convs = await api.get('/chat/conversations')
    const unreadMap = {}
    const timeMap = {}
    convs.forEach(c => {
      if (c.unread > 0) unreadMap[c.id] = c.unread
      if (c.last_time) timeMap[c.id] = new Date(c.last_time).getTime()
    })
    unreadByUser.value = unreadMap
    contactsLastTime.value = timeMap
  } catch {}
}

function openPluginManager(key) { managingPlugin.value = key }

async function loadMyPlugins() {
  if (!authStore.isLoggedIn) return
  try {
    const catalog = await api.get('/plugins')
    catalog.forEach(p => allPluginsMeta.value[p.key] = p)
    myPlugins.value = await api.get(`/plugins/user/${authStore.userId}`)
    const saved = localStorage.getItem(`plugin_order_${authStore.userId}`)
    if (saved) pluginOrder.value = JSON.parse(saved)
  } catch {}
}

function savePluginOrder() {
  localStorage.setItem(`plugin_order_${authStore.userId}`, JSON.stringify(orderedPlugins.value))
  savePluginLayoutCloud()
}

function onDragStart(idx) { dragIdx.value = idx }
function onDragOver(idx) { dragOverIdx.value = idx }
function onDragEnd() {
  if (dragIdx.value !== dragOverIdx.value && dragOverIdx.value >= 0) {
    const arr = [...orderedPlugins.value]
    const [moved] = arr.splice(dragIdx.value, 1)
    arr.splice(dragOverIdx.value, 0, moved)
    pluginOrder.value = arr
    savePluginOrder()
  }
  dragIdx.value = -1; dragOverIdx.value = -1
}

const myPostCount = ref(0)
const myFollowerCount = ref(0)
const myFollowingCount = ref(0)

async function loadSideData() {
  try { hotPosts.value = await api.get('/posts/hot') } catch {}
  try { mutualUsers.value = await api.get('/users/mutual-follows') } catch {}
  try { myFollowing.value = await api.get('/users/my-following') } catch {}
  loadUnread()
  if (authStore.isLoggedIn) {
    try {
      const me = await api.get('/auth/me')
      myPostCount.value = me.postCount
      myFollowerCount.value = me.followerCount
      myFollowingCount.value = me.followingCount
    } catch {}
    loadMyPlugins()
  }
}

function searchUser() {
  if (searchKey.value.trim()) router.push('/')
  // Could redirect to search results page
}

async function quickFollow(u) {
  try { await api.post(`/users/${u.id}/follow`); ElMessage.success('已关注') } catch {}
}

async function handleLogout() { authStore.logout(); router.push('/login') }

async function onSideAvatarChange(e) {
  const file = e.target.files[0]; if (!file) return
  const fd = new FormData(); fd.append('file', file)
  try {
    const res = await api.post('/upload', fd, { headers: { 'Content-Type': 'multipart/form-data' } })
    await api.put('/users/profile', { avatar: res.url })
    authStore.updateUser({ avatar: res.url })
    ElMessage.success('头像已更新')
  } catch (err) { ElMessage.error('上传失败') }
  e.target.value = ''
}

onMounted(() => {
  window.addEventListener('plugins-changed', onPluginsChanged)
  loadPluginLayout()
  loadSideData()
})
onUnmounted(() => {
  window.removeEventListener('plugins-changed', onPluginsChanged)
})

// 从插件市场返回时刷新已安装列表
watch(() => route.path, (to, from) => {
  if (from === '/plugins' && authStore.isLoggedIn) {
    loadMyPlugins()
    // 路由切换时重新同步隐藏状态，无需手动刷新
    hiddenPlugins.value = JSON.parse(localStorage.getItem('hidden_plugins') || '[]')
    const savedOrder = localStorage.getItem(`plugin_order_${authStore.userId}`)
    if (savedOrder) pluginOrder.value = JSON.parse(savedOrder)
  }
})
</script>

<style>
/* ═══════════ Global Reset ═══════════ */
.app { display: flex; min-height: 100vh; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'PingFang SC', 'Microsoft YaHei', sans-serif; position: relative; transition: background-image 0.4s ease; }
.app::before { content: ''; position: fixed; inset: 0; z-index: 0; background: #f5f6fa; opacity: var(--wp-overlay-opacity, 0.25); pointer-events: none; transition: opacity 0.4s ease; }
.app.mobile { flex-direction: column; }

/* ═══════════ LEFT SIDEBAR (240px) ═══════════ */
.sidebar {
  width: 260px; flex-shrink: 0; height: 100vh; position: sticky; top: 0; overflow-y: auto; z-index: 1;
  background: linear-gradient(180deg, #fff 0%, #fafbff 100%);
  border-right: 1px solid rgba(0,0,0,0.06); padding: 20px 16px;
  display: flex; flex-direction: column; gap: 16px;
  scrollbar-width: thin;
}
.side-user-card { text-align: center; padding: 8px 0 16px; border-bottom: 1px solid #f0f0f0; }
.side-avatar-wrap { position: relative; width: 72px; height: 72px; margin: 0 auto 10px; cursor: pointer; }
.side-avatar {
  display: block; width: 72px; height: 72px; border-radius: 50%; overflow: hidden;
  background: linear-gradient(135deg, #ff6b81, #ffd93d); text-decoration: none;
  box-shadow: 0 4px 16px rgba(255,107,129,0.25); transition: .3s;
}
.side-avatar:hover { transform: scale(1.05); }
.side-avatar-edit {
  position: absolute; inset: 0; border-radius: 50%; display: flex; align-items: center; justify-content: center;
  background: rgba(0,0,0,0.35); opacity: 0; transition: .2s; font-size: 22px; pointer-events: none;
}
.side-avatar-wrap:hover .side-avatar-edit { opacity: 1; }
.side-avatar img { width: 100%; height: 100%; object-fit: cover; }
.side-avatar-text { display: flex; align-items: center; justify-content: center; height: 100%; color: #fff; font-size: 32px; font-weight: 700; }
.side-name { font-size: 16px; font-weight: 700; color: #1d1d1f; text-decoration: none; display: block; }
.side-name:hover { color: #ff6b81; }
.side-bio { font-size: 12px; color: #999; margin: 4px 0 10px; }
.side-stats { display: flex; justify-content: center; gap: 16px; }
.side-stat { display: flex; flex-direction: column; align-items: center; text-decoration: none; }
.side-stat strong { font-size: 16px; color: #1d1d1f; }
.side-stat span { font-size: 10px; color: #999; }
/* Guest */
.side-guest-card { text-align: center; padding: 8px 0 16px; border-bottom: 1px solid #f0f0f0; }
.guest-avatar { font-size: 48px; margin-bottom: 8px; }
.guest-text { font-size: 13px; color: #999; margin-bottom: 12px; }
.guest-btns { display: flex; gap: 8px; justify-content: center; }
.guest-btn { padding: 6px 20px; border-radius: 20px; font-size: 13px; text-decoration: none; border: 1px solid #ddd; color: #666; transition: .2s; }
.guest-btn.primary { background: #ff6b81; color: #fff; border-color: #ff6b81; }
/* Nav */
.side-nav { display: flex; flex-direction: column; gap: 2px; }
/* Section */
.side-section { border-top: 1px solid #f0f0f0; padding-top: 10px; }
.side-section-title { font-size: 10px; font-weight: 600; color: #bbb; text-transform: uppercase; letter-spacing: 2px; padding: 0 14px; margin-bottom: 4px; }
.side-nav-item {
  display: flex; align-items: center; gap: 10px; padding: 10px 14px; border-radius: 10px;
  text-decoration: none; color: #555; font-size: 14px; transition: .15s;
}
.side-nav-item:hover, .side-nav-item.active { background: rgba(255,107,129,0.08); color: #ff6b81; font-weight: 600; }
.nav-icon { font-size: 18px; width: 24px; text-align: center; }
/* Actions */
.side-actions { display: flex; gap: 8px; }
.action-btn {
  flex: 1; text-align: center; padding: 10px; border-radius: 12px; text-decoration: none;
  font-size: 13px; font-weight: 600; transition: .2s;
}
.moment-btn { background: linear-gradient(135deg, rgba(255,107,129,0.1), rgba(255,107,129,0.05)); color: #ff6b81; }
.article-btn { background: linear-gradient(135deg, rgba(107,197,255,0.1), rgba(107,197,255,0.05)); color: #6bc5ff; }
.action-btn:hover { transform: translateY(-1px); box-shadow: 0 4px 12px rgba(0,0,0,0.08); }
/* Hot */
.side-hot { padding: 12px 0; border-top: 1px solid #f0f0f0; }
.side-title { font-size: 13px; font-weight: 600; color: #888; margin-bottom: 10px; }
.hot-item { padding: 6px 8px; border-radius: 8px; cursor: pointer; transition: .15s; }
.hot-item:hover { background: rgba(0,0,0,0.02); }
.hot-user { font-size: 11px; color: #ff6b81; margin-right: 6px; }
.hot-text { font-size: 11px; color: #888; }
/* Side Footer */
.side-footer { margin-top: auto; padding-top: 12px; border-top: 1px solid #f0f0f0; display: flex; gap: 12px; font-size: 11px; }
.side-footer a, .side-footer span { color: #bbb; text-decoration: none; }
.side-footer a:hover { color: #ff6b81; }

/* ═══════════ MAIN ═══════════ */
.main-wrapper { flex: 1; min-width: 0; display: flex; flex-direction: column; position: relative; z-index: 1; }
.main-content { flex: 1; padding: 24px 32px; max-width: 720px; margin: 0 auto; width: 100%; }

/* ═══════════ RIGHT PANEL (280px) ═══════════ */
.right-panel {
  width: 270px; flex-shrink: 0; height: 100vh; position: sticky; top: 0; overflow-y: auto;
  padding: 20px 16px; display: flex; flex-direction: column; gap: 16px;
  border-left: 1px solid rgba(0,0,0,0.04); background: rgba(255,255,255,0.4);
}
.panel-search { display: flex; gap: 6px; }
.panel-search input {
  flex: 1; padding: 8px 14px; border: 1px solid #eee; border-radius: 20px; font-size: 13px; outline: none;
}
.panel-search input:focus { border-color: #ff6b81; }
.panel-search button { border: none; background: #ff6b81; color: #fff; width: 36px; border-radius: 50%; cursor: pointer; font-size: 14px; }
.panel-card { background: #fff; border-radius: 16px; padding: 16px; box-shadow: 0 1px 4px rgba(0,0,0,0.04); }
.panel-title { font-size: 13px; font-weight: 600; margin-bottom: 12px; color: #555; }
.user-row { display: flex; align-items: center; gap: 8px; margin-bottom: 10px; }
.user-row-avatar {
  width: 34px; height: 34px; border-radius: 50%; overflow: hidden; flex-shrink: 0; text-decoration: none;
  display: flex; align-items: center; justify-content: center;
  background: linear-gradient(135deg, #ddd, #eee); font-size: 13px; color: #888;
}
.user-row-avatar img { width: 100%; height: 100%; object-fit: cover; }
.user-row-name { flex: 1; font-size: 13px; color: #333; text-decoration: none; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.user-row-name:hover { color: #ff6b81; }
/* AI行内入口 */
.ai-inline { border-bottom: 1px solid #f8f8f8; padding-bottom: 8px; margin-bottom: 8px; }
.ai-avatar-sm { width: 34px; height: 34px; border-radius: 50%; background: linear-gradient(135deg, #667eea, #764ba2); display: flex; align-items: center; justify-content: center; font-size: 16px; text-decoration: none; }
.ai-badge-sm { font-size: 9px; padding: 1px 6px; border-radius: 8px; background: rgba(102,126,234,0.1); color: #667eea; margin-left: auto; }

.chat-hint { font-size: 13px; opacity: 0.5; transition: .15s; margin-left: auto; }
.user-row:hover .chat-hint { opacity: 1; }
.following-scroll { max-height: 250px; overflow-y: auto; scrollbar-width: thin; }
.follow-sm { border: 1px solid #ff6b81; background: none; color: #ff6b81; font-size: 11px; padding: 2px 10px; border-radius: 12px; cursor: pointer; }
.tips-card p { font-size: 12px; color: #aaa; line-height: 1.6; margin-bottom: 4px; }
.panel-manage { font-size: 11px; color: #ff6b81; text-decoration: none; float: right; font-weight: 400; }
.plugin-drag-item { position: relative; transition: opacity .15s, transform .15s; }
.plugin-drag-item.dragging { opacity: 0.5; }
.plugin-drag-item.over { transform: translateY(4px); }
.drag-handle { position: absolute; left: -8px; top: 8px; cursor: grab; color: #ddd; font-size: 16px; z-index: 1; user-select: none; padding: 4px; }
.drag-handle:active { cursor: grabbing; color: #ff6b81; }
.plugin-drag-item:hover .drag-handle { color: #ccc; }
.plugin-mini-list { display: flex; flex-direction: column; gap: 6px; }
.plugin-mini { display: flex; align-items: center; gap: 6px; padding: 4px 6px; border-radius: 8px; background: #fafbfc; font-size: 12px; }
.plugin-mini-name { flex: 1; color: #555; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; text-decoration: none; }
.plugin-mini-name:hover { color: #ff6b81; }
.plugin-mini-remove { border: none; background: none; color: #ddd; cursor: pointer; font-size: 10px; padding: 2px; }
.plugin-mini-remove:hover { color: #ef4444; }

/* ═══════════ MOBILE ═══════════ */
.m-header {
  display: flex; align-items: center; justify-content: space-between; padding: 0 16px; height: 48px;
  background: rgba(255,255,255,0.9); backdrop-filter: blur(10px); border-bottom: 1px solid rgba(0,0,0,0.05); flex-shrink: 0;
}
.m-logo { font-size: 17px; font-weight: 700; color: #ff6b81; }
.m-actions { display: flex; align-items: center; gap: 12px; }
.m-write-btn { text-decoration: none; font-size: 20px; }
.m-avatar {
  width: 32px; height: 32px; border-radius: 50%; overflow: hidden; text-decoration: none; display: flex; align-items: center; justify-content: center;
  background: linear-gradient(135deg, #ff6b81, #ffd93d); color: #fff; font-size: 13px; font-weight: 600;
}
.m-avatar img { width: 100%; height: 100%; object-fit: cover; }
.tabbar {
  display: flex; position: fixed; bottom: 0; left: 0; right: 0; z-index: 100;
  background: rgba(255,255,255,0.92); backdrop-filter: blur(20px);
  border-top: 1px solid rgba(0,0,0,0.06); padding: 6px 0 max(6px, env(safe-area-inset-bottom));
  justify-content: space-around;
}
.tab-item { display: flex; flex-direction: column; align-items: center; text-decoration: none; color: #999; gap: 1px; }
.tab-item.router-link-active { color: #ff6b81; }
.tab-item span { font-size: 20px; }
.tab-item small { font-size: 10px; }

/* ═══════════ Responsive ═══════════ */
@media (max-width: 1200px) { .right-panel { display: none; } }
@media (max-width: 767px) {
  .sidebar { display: none; }
  .app.mobile { display: flex; }
  .main-content { padding: 12px; padding-bottom: 70px; }
  .tabbar { display: flex; }
}
</style>
