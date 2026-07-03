<template>
  <div class="messages-page">
    <h2 class="page-title">💬 消息中心</h2>
    <!-- Notifications list -->
    <div class="msg-list" v-if="notifications.length">
      <div class="msg-item" v-for="n in notifications" :key="n.id" @click="goPost(n.postId)">
        <div class="msg-avatar">
          <img v-if="n.user?.avatar" :src="n.user.avatar" />
          <span v-else>{{ (n.user?.nickname || n.user?.username || '?')[0] }}</span>
        </div>
        <div class="msg-body">
          <div class="msg-text">
            <strong>{{ n.user?.nickname || n.user?.username }}</strong>
            {{ n.type === 'like' ? '赞了你的' : n.type === 'comment' ? '评论了你的' : '回复了你的' }}
            <span class="msg-type-tag">{{ n.type === 'like' ? '帖子' : '评论' }}</span>
          </div>
          <div class="msg-content" v-if="n.content">{{ n.content }}</div>
          <div class="msg-time">{{ formatTime(n.createdAt) }}</div>
        </div>
      </div>
    </div>
    <div class="empty" v-else>
      <div class="empty-icon">📭</div>
      <p>暂无消息</p>
      <p class="empty-hint">当有人点赞或评论你的内容时，会在这里显示</p>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import api from '../utils/api'

const router = useRouter()
const notifications = ref([])

async function loadNotifications() {
  try { notifications.value = await api.get('/messages') } catch {}
}

function goPost(id) { if (id) router.push('/post/' + id) }
function formatTime(t) {
  if (!t) return ''
  const d = new Date(t), now = new Date(), diff = now - d
  if (diff < 60000) return '刚刚'
  if (diff < 3600000) return Math.floor(diff / 60000) + '分钟前'
  if (diff < 86400000) return Math.floor(diff / 3600000) + '小时前'
  return `${d.getMonth() + 1}月${d.getDate()}日`
}

onMounted(loadNotifications)
</script>

<style scoped>
.messages-page { max-width: 600px; }
.page-title { font-size: 22px; font-weight: 700; margin-bottom: 20px; }
.msg-list { display: flex; flex-direction: column; gap: 2px; }
.msg-item {
  display: flex; gap: 12px; padding: 14px 16px; background: #fff; border-radius: 12px;
  cursor: pointer; transition: .15s;
}
.msg-item:hover { background: #fafbfc; }
.msg-avatar {
  width: 42px; height: 42px; border-radius: 50%; overflow: hidden; flex-shrink: 0;
  display: flex; align-items: center; justify-content: center;
  background: linear-gradient(135deg, #ff6b81, #ffd93d); font-size: 18px; color: #fff;
}
.msg-avatar img { width: 100%; height: 100%; object-fit: cover; }
.msg-body { flex: 1; min-width: 0; }
.msg-text { font-size: 14px; color: #333; }
.msg-text strong { color: #1d1d1f; }
.msg-type-tag { font-size: 11px; padding: 0 6px; background: rgba(255,107,129,0.1); color: #ff6b81; border-radius: 4px; }
.msg-content { font-size: 13px; color: #888; margin-top: 3px; }
.msg-time { font-size: 11px; color: #bbb; margin-top: 3px; }
.empty { text-align: center; padding: 60px 20px; }
.empty-icon { font-size: 48px; margin-bottom: 12px; }
.empty p { font-size: 15px; color: #999; }
.empty-hint { font-size: 12px !important; color: #ccc !important; margin-top: 6px; }
</style>
