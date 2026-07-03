<template>
  <div class="space-page-wrapper">
    <div class="space" v-if="user">
    <!-- Cover -->
    <div class="cover" :style="user.cover ? `background-image:url(${user.cover})` : ''">
      <div class="cover-overlay"></div>
    </div>
    <!-- Profile card -->
    <div class="profile-card">
      <div class="avatar-wrap" :class="{ 'is-self': isSelf }" @click="isSelf && $refs.avatarInput.click()" :title="isSelf ? '点击更换头像' : ''">
        <img v-if="user.avatar" :src="user.avatar" class="avatar" />
        <span v-else class="avatar-text">{{ (user.nickname || user.username)[0] }}</span>
        <div class="avatar-hover-edit" v-if="isSelf">📷</div>
        <input ref="avatarInput" type="file" accept="image/*" hidden @change="onAvatarChange" />
      </div>
      <div class="profile-info">
        <h2 class="profile-name">{{ user.nickname || user.username }}</h2>
        <p class="profile-bio">{{ user.bio || '这个人很懒，什么都没写...' }}</p>
        <div class="profile-stats">
          <span><strong>{{ user.postCount }}</strong> 动态</span>
          <span><strong>{{ user.followerCount }}</strong> 粉丝</span>
          <span><strong>{{ user.followingCount }}</strong> 关注</span>
        </div>
      </div>
      <div class="profile-actions" v-if="authStore.isLoggedIn && authStore.userId !== user.id">
        <el-button round size="small" :type="following ? '' : 'primary'" @click="toggleFollow">{{ following ? '已关注' : '+ 关注' }}</el-button>
      </div>
    </div>
    <!-- Visitors -->
    <div class="visitors-bar" v-if="user.visitors && user.visitors.length">
      <span class="visitors-label">最近访客</span>
      <div class="visitors-list">
        <router-link v-for="v in user.visitors" :key="v.id" :to="'/space/' + v.id" class="visitor-avatar" :title="v.nickname">
          <img v-if="v.avatar" :src="v.avatar" />
          <span v-else>{{ v.nickname[0] }}</span>
        </router-link>
      </div>
    </div>
    <!-- Content Tabs -->
    <div class="space-tabs">
      <button :class="{ active: tab === 'moment' }" @click="tab = 'moment'">说说</button>
      <button :class="{ active: tab === 'article' }" @click="tab = 'article'">日志</button>
      <button :class="{ active: tab === 'board' }" @click="tab = 'board'">💬 留言</button>
    </div>
    <!-- Message Board -->
    <div v-if="tab === 'board'" class="board-section">
      <div class="board-card">
        <div class="board-msg" v-for="m in boardMessages" :key="m.id">
          <div class="board-avatar">
            <img v-if="m.user?.avatar" :src="m.user.avatar" />
            <span v-else>{{ (m.user?.nickname || m.user?.username || '?')[0] }}</span>
          </div>
          <div class="board-body">
            <div class="board-header">
              <strong>{{ m.user?.nickname || m.user?.username }}</strong>
              <small>{{ fmtBoardTime(m.createdAt) }}</small>
            </div>
            <div class="board-content">{{ m.content }}</div>
          </div>
        </div>
        <div class="board-empty" v-if="!boardMessages.length">暂无留言，来留第一条吧</div>
        <div class="board-input" v-if="authStore.isLoggedIn">
          <input v-model="boardText" placeholder="写下留言..." @keyup.enter="sendBoardMsg" />
          <button @click="sendBoardMsg" :disabled="!boardText.trim()">发送</button>
        </div>
      </div>
    </div>
    <!-- Posts -->
    <div v-else>
      <div v-if="loading" class="loading">加载中...</div>
      <template v-else>
        <PostCard v-for="post in posts" :key="post.id" :post="post" @like="toggleLike(post)" @click="goPost(post.id)" />
        <div class="empty" v-if="!posts.length">还没有发布任何内容</div>
      </template>
    </div>
  </div>
</div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted, watch, inject } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuthStore } from '../stores/auth'
import api from '../utils/api'
import { ElMessage } from 'element-plus'
import PostCard from './PostCard.vue'

const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()
const user = ref(null)
const posts = ref([])
const loading = ref(false)
const tab = ref('moment')
const following = ref(false)
const isSelf = computed(() => authStore.isLoggedIn && authStore.userId === Number(route.params.id))
const boardMessages = ref([])
const boardText = ref('')
const boardPostId = ref(null)

const setSpaceWallpaper = inject('setSpaceWallpaper', () => {})

async function loadBoard() {
  try {
    const res = await api.get('/posts', { params: { userId: route.params.id, pageSize: 1 } })
    if (res.list[0]?.id) {
      boardPostId.value = res.list[0].id
      boardMessages.value = await api.get(`/posts/${res.list[0].id}/comments`)
    }
  } catch {}
}

async function sendBoardMsg() {
  if (!boardText.value.trim()) return
  if (!boardPostId.value) {
    ElMessage.warning('该用户还没有帖子，无法留言')
    return
  }
  try {
    const c = await api.post(`/posts/${boardPostId.value}/comments`, { content: boardText.value })
    boardMessages.value.push(c)
    boardText.value = ''
  } catch (e) { ElMessage.error('留言失败') }
}

function fmtBoardTime(t) {
  if (!t) return ''
  const d = new Date(t), diff = Date.now() - d
  if (diff < 3600000) return Math.floor(diff/60000) + '分钟前'
  if (diff < 86400000) return Math.floor(diff/3600000) + '小时前'
  return (d.getMonth()+1) + '月' + d.getDate() + '日'
}

async function onAvatarChange(e) {
  const file = e.target.files[0]; if (!file) return
  const fd = new FormData(); fd.append('file', file)
  try {
    const res = await api.post('/upload', fd, { headers: { 'Content-Type': 'multipart/form-data' } })
    await api.put('/users/profile', { avatar: res.url })
    user.value.avatar = res.url
    authStore.updateUser({ avatar: res.url })
    ElMessage.success('头像已更新')
  } catch (err) { ElMessage.error('上传失败') }
  e.target.value = ''
}

async function loadUser() {
  try {
    user.value = await api.get(`/users/${route.params.id}`)
    following.value = false
    // 通知 App.vue 更新全局背景为空间主人的壁纸
    if (!isSelf.value) setSpaceWallpaper(user.value.wallpaper)
  } catch (e) { ElMessage.error('用户不存在'); router.push('/') }
}

async function loadPosts() {
  loading.value = true
  try {
    const res = await api.get('/posts', { params: { userId: route.params.id, type: tab.value, pageSize: 20 } })
    posts.value = res.list
  } catch (e) {}
  finally { loading.value = false }
}

async function toggleLike(post) {
  if (!authStore.isLoggedIn) return ElMessage.warning('请先登录')
  try {
    const res = await api.post(`/posts/${post.id}/like`)
    post.isLiked = res.liked
    post.likeCount += res.liked ? 1 : -1
  } catch (e) {}
}

async function toggleFollow() {
  try {
    const res = await api.post(`/users/${user.value.id}/follow`)
    following.value = res.following
    user.value.followerCount += res.following ? 1 : -1
    ElMessage.success(res.message)
  } catch (e) { ElMessage.error(e.response?.data?.error || '操作失败') }
}

function goPost(id) { router.push(`/post/${id}`) }

watch(tab, loadPosts)
onMounted(() => { loadUser(); loadPosts(); loadBoard() })
onUnmounted(() => { setSpaceWallpaper(null) })
</script>

<style scoped>
.space { max-width: 720px; margin: -20px auto 0; position: relative; z-index: 1; }
.space-page-wrapper { position: relative; min-height: 100vh; }
.cover {
  height: 240px; border-radius: 0 0 20px 20px;
  background: linear-gradient(135deg, #ff6b81, #ffd93d, #6bc5ff);
  background-size: cover; background-position: center; position: relative; overflow: hidden;
}
.cover-overlay { position: absolute; inset: 0; background: linear-gradient(transparent 60%, rgba(0,0,0,0.1)); }
.profile-card {
  display: flex; align-items: flex-end; gap: 16px;
  margin-top: -50px; padding: 0 20px 20px; position: relative; z-index: 1;
}
.avatar-wrap {
  width: 90px; height: 90px; border-radius: 50%; overflow: hidden; border: 4px solid #fff;
  box-shadow: 0 4px 12px rgba(0,0,0,0.1); flex-shrink: 0;
  background: linear-gradient(135deg, #ff6b81, #ffd93d);
  display: flex; align-items: center; justify-content: center;
}
.avatar-wrap img { width: 100%; height: 100%; object-fit: cover; }
.avatar-text { color: #fff; font-size: 36px; font-weight: 700; }
.avatar { width: 100%; height: 100%; object-fit: cover; }
.avatar-wrap.is-self { cursor: pointer; position: relative; }
.avatar-wrap.is-self:hover .avatar-hover-edit { opacity: 1; }
.avatar-wrap.is-self:hover img, .avatar-wrap.is-self:hover .avatar-text { opacity: 0.7; }
.avatar-hover-edit {
  position: absolute; inset: 0; display: flex; align-items: center; justify-content: center;
  background: rgba(0,0,0,0.3); opacity: 0; transition: .2s;
  font-size: 24px; border-radius: 50%; color: #fff; pointer-events: none;
}
.profile-info { flex: 1; padding-bottom: 8px; }
.profile-name { font-size: 22px; font-weight: 700; }
.profile-bio { font-size: 13px; color: #999; margin: 4px 0 8px; }
.profile-stats { display: flex; gap: 16px; font-size: 12px; color: #999; }
.profile-stats strong { color: #333; font-size: 15px; margin-right: 3px; }
.profile-actions { padding-bottom: 4px; }
.visitors-bar {
  display: flex; align-items: center; gap: 10px; padding: 12px 20px;
  background: #fff; border-radius: 14px; margin: 0 0 14px; box-shadow: var(--shadow);
}
.visitors-label { font-size: 12px; color: #999; flex-shrink: 0; }
.visitors-list { display: flex; gap: 8px; overflow-x: auto; }
.visitor-avatar {
  width: 32px; height: 32px; border-radius: 50%; overflow: hidden; flex-shrink: 0;
  display: flex; align-items: center; justify-content: center;
  background: linear-gradient(135deg, #ddd, #eee); font-size: 12px; color: #666; text-decoration: none;
}
.visitor-avatar img { width: 100%; height: 100%; object-fit: cover; }
.space-tabs { display: flex; gap: 0; margin-bottom: 14px; background: #fff; border-radius: 14px; overflow: hidden; box-shadow: var(--shadow); }
.space-tabs button {
  flex: 1; padding: 12px; border: none; background: none; font-size: 14px; cursor: pointer; color: #666; transition: .2s;
}
.space-tabs button.active { color: var(--qzone-primary); font-weight: 600; box-shadow: inset 0 -2px 0 var(--qzone-primary); }
.loading, .empty { text-align: center; padding: 40px; color: #999; }
.board-section { margin-top: 8px; }
.board-card { background: #fff; border-radius: 16px; padding: 18px; box-shadow: var(--shadow); }
.board-msg { display: flex; gap: 10px; padding: 10px 0; border-bottom: 1px solid #f8f8f8; }
.board-avatar { width: 34px; height: 34px; border-radius: 50%; overflow: hidden; flex-shrink: 0; display: flex; align-items: center; justify-content: center; background: linear-gradient(135deg, #ddd, #eee); font-size: 13px; color: #888; }
.board-avatar img { width: 100%; height: 100%; object-fit: cover; }
.board-body { flex: 1; }
.board-header { display: flex; align-items: center; gap: 6px; margin-bottom: 2px; }
.board-header strong { font-size: 13px; color: #ff6b81; }
.board-header small { font-size: 10px; color: #ccc; }
.board-content { font-size: 14px; color: #444; line-height: 1.5; }
.board-empty { text-align: center; padding: 30px; color: #ccc; font-size: 13px; }
.board-input { display: flex; gap: 8px; margin-top: 14px; padding-top: 12px; border-top: 1px solid #f5f5f5; }
.board-input input { flex: 1; padding: 10px 14px; border: 1px solid #eee; border-radius: 20px; font-size: 13px; outline: none; }
.board-input input:focus { border-color: #ff6b81; }
.board-input button { padding: 8px 20px; border: none; border-radius: 20px; background: #ff6b81; color: #fff; font-size: 13px; cursor: pointer; }
.board-input button:disabled { opacity: 0.5; }

@media (max-width: 767px) {
  .cover { height: 160px; }
  .avatar-wrap { width: 70px; height: 70px; }
  .profile-name { font-size: 18px; }
}
</style>
