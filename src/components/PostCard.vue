<template>
  <div class="post-card" @click="goDetail">
    <!-- Author -->
    <div class="card-header">
      <router-link :to="'/space/' + post.user.id" class="author-avatar" @click.stop>
        <img v-if="post.user.avatar" :src="post.user.avatar" />
        <span v-else class="avatar-placeholder">{{ (post.user.nickname || post.user.username)[0] }}</span>
      </router-link>
      <div class="author-info">
        <router-link :to="'/space/' + post.user.id" class="author-name" @click.stop>{{ post.user.nickname || post.user.username }}</router-link>
        <span class="post-time">{{ formatTime(post.createdAt) }}<span class="post-views" v-if="post.viewCount"> · 👁️ {{ post.viewCount }}</span></span>
      </div>
      <span class="post-type-tag" :class="post.type">{{ post.type === 'moment' ? '说说' : '日志' }}</span>
      <span class="post-pending-tag" v-if="post.status === 'pending'">⏳ 审核中</span>
    </div>
    <!-- Title -->
    <h3 class="card-title" v-if="post.title">{{ post.title }}</h3>
    <!-- Content -->
    <div class="card-content" :class="{ expanded: contentExpanded }" @click.stop="contentExpanded = !contentExpanded">{{ post.content }}</div>
    <div class="expand-hint" v-if="needsExpand" @click.stop="contentExpanded = !contentExpanded">
      {{ contentExpanded ? '收起 ▲' : '展开全文 ▼' }}
    </div>
    <!-- Countdown（仅AI播报帖子） -->
    <div class="post-countdown" v-if="isBotPost && remaining > 0">⏳ {{ countdownText }}后消失</div>
    <!-- Images -->
    <div class="card-images" v-if="post.images && post.images.length">
      <img v-for="(url, i) in post.images" :key="i" :src="url" class="card-img" :class="'img-' + Math.min(post.images.length, 3)" @click.stop="previewMedia(url)" />
    </div>
    <!-- Actions -->
    <div class="card-actions" @click.stop>
      <button class="action-btn" :class="{ liked: post.isLiked }" @click="$emit('like')">
        {{ post.isLiked ? '❤️' : '🤍' }} {{ post.likeCount || 0 }}
      </button>
      <button class="action-btn" @click="goDetail">💬 {{ post.commentCount || 0 }}</button>
      <button v-if="isOwner" class="action-btn del" @click="deletePost">🗑️</button>
    </div>
    <!-- Comments (inline) -->
    <div class="card-comments" v-if="comments.length" @click.stop>
      <div class="comment-inline" v-for="c in visibleComments" :key="c.id">
        <div class="ci-avatar" @click="goDetail">
          <img v-if="c.user?.avatar" :src="c.user.avatar" />
          <span v-else>{{ (c.user?.nickname || c.user?.username || '?')[0] }}</span>
        </div>
        <div class="ci-body" @click="startCardReply(c)">
          <strong>{{ c.user?.nickname || c.user?.username }}</strong>
          <template v-if="c.replyToUser"> 回复 <span class="ci-reply-to">@{{ c.replyToUser }}</span></template>
          ：<span>{{ c.content }}</span>
        </div>
      </div>
      <!-- 内联回复框 -->
      <div class="ci-reply-row" v-if="cardReplying">
        <span class="ci-reply-label">回复 @{{ cardReplyName }}：</span>
        <input v-model="cardReplyText" :placeholder="'回复 ' + cardReplyName" @keyup.enter="sendCardReply" ref="cardReplyInput" />
        <button @click="sendCardReply">发送</button>
      </div>
      <div class="comment-expand" v-if="comments.length > 3" @click="showAll = !showAll">
        {{ showAll ? '收起评论 ▲' : `查看全部 ${comments.length} 条评论 ▼` }}
      </div>
    </div>

    <!-- 图片灯箱 -->
    <Teleport to="body">
      <div class="lightbox-overlay" v-if="lightboxUrl" @click="closeLightbox">
        <img :src="lightboxUrl" @click.stop />
        <button class="lightbox-close" @click="closeLightbox">✕</button>
      </div>
    </Teleport>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '../stores/auth'
import { ElMessage, ElMessageBox } from 'element-plus'
import api from '../utils/api'

const props = defineProps({
  post: { type: Object, required: true, default: () => ({ user: {}, content: '', images: [], viewCount: 0, likeCount: 0, commentCount: 0, createdAt: null, type: 'moment' }) }
})
const emit = defineEmits(['click', 'like', 'deleted'])
const router = useRouter()
const authStore = useAuthStore()
const isOwner = computed(() => authStore.userId === props.post.user.id)
const isBotPost = computed(() => props.post.user?.username === 'ai_news_bot')

const comments = ref([])
const showAll = ref(false)
const contentExpanded = ref(false)
const needsExpand = computed(() => {
  const c = props.post.content || ''
  return c.length > 200 || (c.match(/\n/g) || []).length > 5
})

// 24小时倒计时
const DELETE_AFTER_MS = 24 * 60 * 60 * 1000
const remaining = ref(0)
let countdownTimer = null

function updateCountdown() {
  if (!props.post.createdAt) { remaining.value = 0; return }
  const expireAt = new Date(props.post.createdAt).getTime() + DELETE_AFTER_MS
  remaining.value = Math.max(0, expireAt - Date.now())
}
const countdownText = computed(() => {
  if (remaining.value <= 0) return ''
  const h = Math.floor(remaining.value / 3600000)
  const m = Math.floor((remaining.value % 3600000) / 60000)
  if (h > 0) return `${h}时${m}分`
  return `${m}分`
})

const visibleComments = computed(() => showAll.value ? comments.value : comments.value.slice(0, 3))

onMounted(async () => {
  if (props.post.commentCount > 0) {
    try {
      const list = await api.get(`/posts/${props.post.id}/comments`)
      // 解析回复引用
      const map = {}; list.forEach(c => { map[c.id] = c })
      list.forEach(c => {
        if (c.parentId && map[c.parentId]) {
          c.replyToUser = map[c.parentId].user?.nickname || map[c.parentId].user?.username
        }
      })
      comments.value = list
    } catch {}
  }
  updateCountdown()
  countdownTimer = setInterval(updateCountdown, 60000)
})

onUnmounted(() => {
  clearInterval(countdownTimer)
})

function goDetail() { router.push(`/post/${props.post.id}`) }

async function deletePost() {
  try {
    await ElMessageBox.confirm('确定删除这条说说？', '确认删除', { type: 'warning' })
    await api.delete(`/posts/${props.post.id}`)
    ElMessage.success('已删除')
    emit('deleted', props.post.id)
  } catch {}
}

function formatTime(t) {
  if (!t) return ''
  const d = new Date(t)
  return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日 ${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`
}

const lightboxUrl = ref(null)
function previewMedia(url) { lightboxUrl.value = url }
function closeLightbox() { lightboxUrl.value = null }

// 卡片内回复
const cardReplying = ref(null)
const cardReplyText = ref('')
const cardReplyInput = ref(null)
const cardReplyName = computed(() => {
  if (!cardReplying.value) return ''
  const c = comments.value.find(x => x.id === cardReplying.value)
  return c?.user?.nickname || c?.user?.username || ''
})

function startCardReply(c) {
  if (!authStore.isLoggedIn) { goDetail(); return }
  if (cardReplying.value === c.id) {
    cardReplying.value = null
    cardReplyText.value = ''
  } else {
    cardReplying.value = c.id
    cardReplyText.value = ''
    setTimeout(() => cardReplyInput.value?.focus(), 100)
  }
}

async function sendCardReply() {
  if (!cardReplyText.value.trim()) return
  try {
    const c = await api.post(`/posts/${props.post.id}/comments`, {
      content: cardReplyText.value.trim(),
      parentId: cardReplying.value
    })
    const parent = comments.value.find(x => x.id === cardReplying.value)
    if (parent) c.replyToUser = parent.user?.nickname || parent.user?.username
    comments.value.push(c)
    cardReplyText.value = ''
    cardReplying.value = null
  } catch { ElMessage.error('回复失败') }
}
</script>

<style scoped>
.post-card {
  background: var(--qzone-card); backdrop-filter: blur(10px);
  border-radius: var(--radius-lg); padding: 20px; margin-bottom: 14px;
  box-shadow: var(--shadow); cursor: pointer; transition: .2s;
}
.post-card:hover { transform: translateY(-1px); box-shadow: 0 4px 20px rgba(0,0,0,0.1); }
.card-header { display: flex; align-items: center; gap: 10px; margin-bottom: 12px; }
.author-avatar { width: 42px; height: 42px; border-radius: 50%; overflow: hidden; display: flex; align-items: center; justify-content: center; background: linear-gradient(135deg, #ff6b81, #ffd93d); flex-shrink: 0; text-decoration: none; }
.author-avatar img { width: 100%; height: 100%; object-fit: cover; }
.avatar-placeholder { color: #fff; font-weight: 600; font-size: 16px; }
.author-info { flex: 1; min-width: 0; }
.author-name { font-size: 14px; font-weight: 600; color: var(--qzone-text); text-decoration: none; }
.author-name:hover { color: var(--qzone-primary); }
.post-time { font-size: 11px; color: #999; display: block; margin-top: 1px; }
.post-type-tag { font-size: 10px; padding: 2px 8px; border-radius: 10px; font-weight: 500; }
.post-type-tag.moment { background: rgba(255,107,129,0.1); color: #ff6b81; }
.post-type-tag.article { background: rgba(107,197,255,0.1); color: #6bc5ff; }
.post-pending-tag { font-size: 10px; padding: 2px 8px; border-radius: 10px; background: rgba(255,193,7,0.15); color: #e6a800; font-weight: 500; }
.card-title { font-size: 16px; font-weight: 600; margin-bottom: 8px; color: var(--qzone-text); }
.card-content { font-size: 15px; line-height: 1.7; color: #333; white-space: pre-wrap; word-break: break-word; margin-bottom: 4px; display: -webkit-box; -webkit-line-clamp: 6; -webkit-box-orient: vertical; overflow: hidden; }
.card-content.expanded { display: block; }
.expand-hint { font-size: 13px; color: #ff6b81; cursor: pointer; margin-bottom: 4px; user-select: none; }
.expand-hint:hover { color: #e55a6f; text-decoration: underline; }
.post-countdown { font-size: 11px; color: #ff9f43; margin-bottom: 8px; }
.card-images { display: grid; gap: 6px; margin-bottom: 12px; }
.card-images:has(.img-1) { grid-template-columns: 1fr; max-width: 300px; }
.card-images:has(.img-2) { grid-template-columns: 1fr 1fr; }
.card-images:has(.img-3) { grid-template-columns: 1fr 1fr 1fr; }
.card-img { width: 100%; aspect-ratio: 1; object-fit: cover; border-radius: 10px; cursor: pointer; transition: .2s; }
.card-img:hover { opacity: 0.9; }
.card-actions { display: flex; gap: 20px; padding-top: 10px; border-top: 1px solid rgba(0,0,0,0.04); }
.action-btn { border: none; background: none; font-size: 14px; cursor: pointer; color: #999; padding: 4px 8px; border-radius: 6px; transition: .2s; }
.action-btn:hover { background: rgba(0,0,0,0.03); }
.action-btn.liked { color: #ff6b81; }
.post-views { color: #bbb; }
.action-btn.del { margin-left: auto; color: #ccc; font-size: 13px; }
.action-btn.del:hover { color: #ef4444; background: rgba(239,68,68,0.06); }

.card-comments { margin-top: 8px; padding-top: 8px; border-top: 1px solid rgba(0,0,0,0.04); }
.comment-inline { display: flex; gap: 8px; padding: 5px 0; align-items: flex-start; }
.ci-avatar { width: 26px; height: 26px; border-radius: 50%; overflow: hidden; flex-shrink: 0; display: flex; align-items: center; justify-content: center; background: linear-gradient(135deg, #e8e8e8, #f0f0f0); font-size: 11px; color: #999; }
.ci-avatar img { width: 100%; height: 100%; object-fit: cover; }
.ci-body { flex: 1; min-width: 0; font-size: 13px; line-height: 1.6; }
.ci-body strong { color: #ff6b81; margin-right: 4px; }
.ci-reply-to { color: #ff6b81; font-weight: 500; font-size: 12px; }
.ci-reply-row { display: flex; align-items: center; gap: 6px; margin: 6px 0 0 34px; }
.ci-reply-label { font-size: 11px; color: #999; white-space: nowrap; }
.ci-reply-row input { flex: 1; padding: 5px 10px; border: 1px solid #eee; border-radius: 14px; font-size: 12px; outline: none; }
.ci-reply-row input:focus { border-color: #ff6b81; }
.ci-reply-row button { padding: 4px 12px; border: none; border-radius: 12px; background: #ff6b81; color: #fff; font-size: 11px; cursor: pointer; }
.comment-expand { font-size: 12px; color: #ff6b81; cursor: pointer; padding: 6px 0 2px; margin-left: 34px; }
.comment-expand:hover { color: #e55a6f; }

/* 图片灯箱 */
.lightbox-overlay {
  position: fixed; inset: 0; z-index: 2000;
  background: rgba(0,0,0,0.85); display: flex; align-items: center; justify-content: center;
  cursor: zoom-out;
}
.lightbox-overlay img {
  max-width: 92vw; max-height: 90vh; object-fit: contain;
  border-radius: 8px; cursor: default;
}
.lightbox-close {
  position: absolute; top: 20px; right: 20px;
  border: none; background: rgba(255,255,255,0.15); color: #fff;
  width: 40px; height: 40px; border-radius: 50%; font-size: 20px;
  cursor: pointer; display: flex; align-items: center; justify-content: center;
}
.lightbox-close:hover { background: rgba(255,255,255,0.3); }
</style>
