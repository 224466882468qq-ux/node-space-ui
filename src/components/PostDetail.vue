<template>
  <div class="detail" v-if="post">
    <button class="back-btn" @click="goBack">← 返回</button>

    <!-- Author Card -->
    <div class="author-card">
      <router-link :to="'/space/' + post.user.id" class="author-avatar">
        <img v-if="post.user.avatar" :src="post.user.avatar" />
        <span v-else>{{ (post.user.nickname || post.user.username)[0] }}</span>
      </router-link>
      <div class="author-info">
        <router-link :to="'/space/' + post.user.id" class="author-name">{{ post.user.nickname || post.user.username }}</router-link>
        <span class="time">{{ post.viewCount }} 次浏览</span>
      </div>
      <span class="post-tag" :class="post.type">{{ post.type === 'moment' ? '说说' : '日志' }}</span>
      <button v-if="isOwner" class="del-btn" @click="deletePost">🗑️</button>
    </div>

    <!-- Title -->
    <h1 class="detail-title" v-if="post.title">{{ post.title }}</h1>

    <!-- Content -->
    <div class="detail-content">{{ post.content }}</div>

    <!-- Images -->
    <div class="detail-images" v-if="post.images && post.images.length">
      <img v-for="(url, i) in post.images" :key="i" :src="url" @click="preview(url)" />
    </div>

    <div class="detail-bar">
      <button class="like-action" :class="{ liked: post.isLiked }" @click="toggleLike">
        {{ post.isLiked ? '❤️' : '🤍' }} {{ post.likeCount || 0 }}
      </button>
      <span class="detail-meta">{{ post.viewCount }} 次浏览 · {{ formatRelativeTime(post.createdAt) }}</span>
    </div>

    <!-- Comments -->
    <div class="comments-section" v-if="authStore.isLoggedIn">
      <h3>评论 {{ comments.length ? '(' + comments.length + ')' : '' }}</h3>

      <!-- 评论列表 -->
      <div class="comment-list" v-if="topComments.length">
        <template v-for="c in visibleComments" :key="c.id">
          <div class="comment-item" :class="{ 'is-replying': replyingTo === c.id }">
            <router-link :to="'/space/' + (c.user?.id || '')" class="comment-avatar" @click.stop>
              <img v-if="c.user?.avatar" :src="c.user.avatar" />
              <span v-else>{{ (c.user?.nickname || c.user?.username || '?')[0] }}</span>
            </router-link>
            <div class="comment-body">
              <div class="comment-main" @click="startReply(c)">
                <router-link :to="'/space/' + (c.user?.id || '')" class="comment-name" @click.stop>{{ c.user?.nickname || c.user?.username }}</router-link>
                <template v-if="c.replyTo">
                  <span class="reply-arrow">回复</span>
                  <span class="at-name">@{{ c.replyTo.nickname || c.replyTo.username }}</span>
                </template>
                <span class="comment-colon">：</span>
                <span class="comment-text">{{ c.content }}</span>
              </div>

              <!-- 子回复列表 -->
              <div class="sub-replies" v-if="getReplies(c.id).length">
                <div class="sub-item" v-for="sub in getReplies(c.id)" :key="sub.id" @click="startReply(c)">
                  <router-link :to="'/space/' + (sub.user?.id || '')" class="sub-name" @click.stop>{{ sub.user?.nickname || sub.user?.username }}</router-link>
                  <span class="reply-arrow">回复</span>
                  <span class="sub-at">@{{ sub.replyTo?.nickname || sub.replyTo?.username || c.user?.nickname }}</span>
                  <span class="comment-colon">：</span>
                  <span class="comment-text">{{ sub.content }}</span>
                  <span class="comment-time sub-time">{{ formatRelativeTime(sub.createdAt) }}</span>
                </div>
              </div>

              <div class="comment-foot">
                <span class="comment-time">{{ formatRelativeTime(c.createdAt) }}</span>
                <button class="reply-link" @click="startReply(c)">回复</button>
              </div>
            </div>
          </div>
        </template>
      </div>
      <div class="comment-empty" v-else>暂无评论，来说点什么吧</div>

      <!-- 底部输入栏（QQ空间风格） -->
      <div class="comment-bar">
        <div class="bar-reply-hint" v-if="replyingTo">
          <span class="hint-text">回复 <b>{{ replyTargetName }}</b></span>
          <button class="hint-cancel" @click="cancelReply">✕</button>
        </div>
        <div class="bar-input-row">
          <input
            v-model="inputText"
            :placeholder="replyingTo ? '回复 ' + replyTargetName + '：' : '说点什么...'"
            @keyup.enter="sendMsg"
            ref="inputRef"
          />
          <button @click="sendMsg" :disabled="!inputText.trim()">发送</button>
        </div>
      </div>
    </div>

    <!-- 图片灯箱 -->
    <Teleport to="body">
      <div class="lightbox-overlay" v-if="lightboxUrl" @click="closeLightbox">
        <img :src="lightboxUrl" @click.stop />
        <button class="lightbox-close" @click="closeLightbox">✕</button>
      </div>
    </Teleport>

    <!-- 未登录提示 -->
    <div class="comments-section" v-else>
      <h3>评论</h3>
      <div class="comment-empty">
        <router-link to="/login">登录</router-link> 后参与评论
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, nextTick } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuthStore } from '../stores/auth'
import api from '../utils/api'
import { formatRelativeTime } from '../utils/time'
import { ElMessage, ElMessageBox } from 'element-plus'

const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()
const post = ref(null)

function goBack() {
  if (window.history.length > 1) router.back()
  else router.push('/')
}
const isOwner = computed(() => post.value && authStore.userId === post.value.user?.id)
const comments = ref([])
const inputText = ref('')
const replyingTo = ref(null)
const inputRef = ref(null)
const showAll = ref(true)

// 当前回复对象的名字
const replyTargetName = computed(() => {
  if (!replyingTo.value) return ''
  const c = comments.value.find(x => x.id === replyingTo.value)
  return c?.user?.nickname || c?.user?.username || ''
})

// 构建回复引用关系（返回新对象，不修改原始数据）
const resolvedComments = computed(() => {
  const map = {}
  comments.value.forEach(c => { map[c.id] = c })
  return comments.value.map(c => {
    if (c.parentId && map[c.parentId]) {
      return { ...c, replyTo: map[c.parentId].user }
    }
    return c
  })
})

const topComments = computed(() => resolvedComments.value.filter(c => !c.parentId))
const visibleComments = computed(() => topComments.value)

function getReplies(parentId) {
  return resolvedComments.value.filter(c => c.parentId === parentId)
}

function startReply(c) {
  if (replyingTo.value === c.id) {
    cancelReply()
  } else {
    replyingTo.value = c.id
    inputText.value = ''
    nextTick(() => inputRef.value?.focus())
  }
}

function cancelReply() {
  replyingTo.value = null
  inputText.value = ''
}

async function sendMsg() {
  if (!inputText.value.trim()) return
  try {
    const body = { content: inputText.value.trim() }
    if (replyingTo.value) body.parentId = replyingTo.value
    const c = await api.post(`/posts/${post.value.id}/comments`, body)
    if (replyingTo.value) {
      const parent = comments.value.find(x => x.id === replyingTo.value)
      if (parent) c.replyTo = parent.user
    }
    comments.value.push(c)
    inputText.value = ''
    replyingTo.value = null
  } catch (e) { console.error('sendMsg:', e); ElMessage.error('发送失败') }
}

onMounted(async () => {
  try {
    const p = await api.get(`/posts/${route.params.id}`)
    post.value = p
    if (typeof p.isLiked === 'boolean') post.value.isLiked = p.isLiked
  } catch (e) { console.error('loadPost:', e); ElMessage.error('帖子不存在或已被删除') }
  try { comments.value = await api.get(`/posts/${route.params.id}/comments`) } catch {}
})

async function toggleLike() {
  if (!authStore.isLoggedIn) return ElMessage.warning('请先登录')
  try {
    const res = await api.post(`/posts/${post.value.id}/like`)
    post.value.isLiked = res.liked
    post.value.likeCount = (post.value.likeCount || 0) + (res.liked ? 1 : -1)
  } catch {}
}

function preview(url) {
  lightboxUrl.value = url
}

const lightboxUrl = ref(null)
function closeLightbox() { lightboxUrl.value = null }

async function deletePost() {
  try {
    await ElMessageBox.confirm('确定删除这条内容？', '确认删除', { type: 'warning' })
    await api.delete(`/posts/${post.value.id}`)
    ElMessage.success('已删除')
    goBack()
  } catch {}
}
</script>

<style scoped>
.detail { max-width: 640px; margin: 0 auto; }
.back-btn { border: none; background: none; color: #888; cursor: pointer; font-size: 14px; padding: 0 0 14px; }
.back-btn:hover { color: #ff6b81; }

.author-card { display: flex; align-items: center; gap: 12px; padding: 16px; background: #fff; border-radius: 16px; margin-bottom: 16px; box-shadow: var(--shadow); }
.author-avatar { width: 48px; height: 48px; border-radius: 50%; overflow: hidden; display: flex; align-items: center; justify-content: center; background: linear-gradient(135deg, #ff6b81, #ffd93d); text-decoration: none; flex-shrink: 0; }
.author-avatar img { width: 100%; height: 100%; object-fit: cover; }
.author-avatar span { color: #fff; font-weight: 600; font-size: 20px; }
.author-info { flex: 1; }
.author-name { font-size: 15px; font-weight: 600; color: #1d1d1f; text-decoration: none; }
.author-name:hover { color: #ff6b81; }
.time { font-size: 12px; color: #bbb; display: block; margin-top: 2px; }
.post-tag { font-size: 10px; padding: 3px 10px; border-radius: 10px; font-weight: 500; }
.post-tag.moment { background: rgba(255,107,129,0.1); color: #ff6b81; }
.post-tag.article { background: rgba(107,197,255,0.1); color: #6bc5ff; }
.del-btn { border: none; background: none; font-size: 16px; cursor: pointer; color: #ccc; padding: 4px 8px; border-radius: 6px; transition: .15s; margin-left: auto; }
.del-btn:hover { color: #ef4444; background: rgba(239,68,68,0.06); }

.detail-title { font-size: 22px; font-weight: 700; margin-bottom: 14px; padding: 0 4px; }
.detail-content { font-size: 16px; line-height: 1.9; color: #333; white-space: pre-wrap; word-break: break-word; padding: 24px; background: #fff; border-radius: 16px; box-shadow: var(--shadow); margin-bottom: 16px; }
.detail-images { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 16px; }
.detail-images img { width: calc(50% - 4px); border-radius: 12px; cursor: pointer; object-fit: cover; transition: .15s; }
.detail-images img:hover { opacity: 0.9; transform: scale(1.02); }

.detail-bar { display: flex; align-items: center; gap: 14px; padding: 12px 0; margin-bottom: 16px; }
.like-action { border: none; background: none; font-size: 15px; cursor: pointer; padding: 4px 0; color: #999; transition: .15s; }
.like-action:hover { transform: scale(1.1); }
.like-action.liked { color: #ff6b81; }
.detail-meta { font-size: 12px; color: #bbb; }

.comments-section { background: #fff; border-radius: 16px; padding: 20px 20px 0; box-shadow: var(--shadow); margin-bottom: 16px; }
.comments-section h3 { font-size: 15px; font-weight: 600; margin-bottom: 14px; padding-bottom: 10px; border-bottom: 1px solid #f0f0f0; }
.comment-empty { text-align: center; padding: 30px; color: #ccc; font-size: 13px; }
.comment-empty a { color: #ff6b81; }

/* 评论列表 */
.comment-list { display: flex; flex-direction: column; }
.comment-item { padding: 12px 0; border-bottom: 1px solid #f8f8f8; }
.comment-item:last-child { border-bottom: none; }
.comment-avatar { width: 36px; height: 36px; border-radius: 50%; overflow: hidden; flex-shrink: 0; display: inline-flex; align-items: center; justify-content: center; background: linear-gradient(135deg, #e0e0e0, #f0f0f0); font-size: 14px; color: #888; text-decoration: none; margin-right: 8px; float: left; }
.comment-avatar img { width: 100%; height: 100%; object-fit: cover; }
.comment-body { overflow: hidden; }

/* 评论主体 */
.comment-main { cursor: pointer; padding: 2px 4px; border-radius: 4px; line-height: 1.7; }
.comment-main:hover, .comment-item.is-replying .comment-main { background: #f0f4ff; }
.comment-name { font-size: 13px; font-weight: 600; color: #3b5998; text-decoration: none; }
.comment-name:hover { text-decoration: underline; }
.reply-arrow { color: #999; margin: 0 4px; font-size: 12px; }
.at-name { color: #3b5998; font-weight: 500; }
.comment-colon { color: #666; }
.comment-text { color: #333; }

/* 子回复 */
.sub-replies { margin: 6px 0 4px; padding: 6px 10px; background: #f8f9fc; border-radius: 8px; border-left: 2px solid #e8ebf0; }
.sub-item { padding: 3px 0 3px 2em; cursor: pointer; line-height: 1.6; font-size: 13px; border-radius: 3px; }
.sub-item:hover { background: #f0f4ff; }
.sub-name { font-size: 12px; font-weight: 600; color: #3b5998; text-decoration: none; }
.sub-at { color: #3b5998; font-weight: 500; font-size: 12px; }
.sub-time { margin-left: 6px; }

/* 评论底部 */
.comment-foot { display: flex; align-items: center; gap: 8px; margin-top: 4px; padding-left: 4px; }
.comment-time { font-size: 11px; color: #bbb; }
.sub-time { font-size: 10px; }
.reply-link { border: none; background: none; font-size: 11px; color: #999; cursor: pointer; padding: 0; }
.reply-link:hover { color: #3b5998; }
.expand-bar { text-align: center; padding: 12px; font-size: 13px; color: #3b5998; cursor: pointer; border-top: 1px solid #f5f5f5; }
.expand-bar:hover { opacity: 0.8; }

/* 底部输入栏 */
.comment-bar { position: sticky; bottom: 0; background: #fff; padding: 10px 20px 16px; border-top: 1px solid #f0f0f0; margin: 0 -20px; border-radius: 0 0 16px 16px; }
.bar-reply-hint { display: flex; align-items: center; justify-content: space-between; padding: 4px 0 8px; font-size: 12px; color: #999; }
.hint-cancel { border: none; background: none; color: #ccc; font-size: 14px; cursor: pointer; padding: 0 4px; }
.hint-cancel:hover { color: #666; }
.bar-input-row { display: flex; gap: 8px; }
.bar-input-row input { flex: 1; padding: 9px 14px; border: 1px solid #e0e0e0; border-radius: 20px; font-size: 13px; outline: none; background: #f5f6f8; }
.bar-input-row input:focus { border-color: #3b5998; background: #fff; }
.bar-input-row button { padding: 7px 18px; border: none; border-radius: 18px; background: #3b5998; color: #fff; font-size: 13px; cursor: pointer; }
.bar-input-row button:disabled { opacity: 0.4; }

/* 图片灯箱 */
.lightbox-overlay {
  position: fixed; inset: 0; z-index: 2000;
  background: rgba(0,0,0,0.85); display: flex; align-items: center; justify-content: center;
  cursor: zoom-out;
}
.lightbox-overlay img {
  max-width: 92vw; max-height: 90vh; object-fit: contain; border-radius: 8px; cursor: default;
}
.lightbox-close {
  position: absolute; top: 20px; right: 20px;
  border: none; background: rgba(255,255,255,0.15); color: #fff;
  width: 40px; height: 40px; border-radius: 50%; font-size: 20px;
  cursor: pointer; display: flex; align-items: center; justify-content: center;
}
.lightbox-close:hover { background: rgba(255,255,255,0.3); }

@media (max-width: 767px) {
  .detail-content { padding: 16px; font-size: 15px; }
  .detail-images img { width: 100%; }
}
</style>
