<template>
  <Teleport to="body">
    <div class="chat-overlay" v-if="target" @click.self="$emit('close')">
      <div class="chat-panel">
        <!-- Header：当前对象 + 切换 + 关闭 -->
        <div class="chat-header">
          <router-link :to="'/space/' + target.id" class="chat-user" @click.stop>
            <div class="chat-avatar">
              <img v-if="target.avatar" :src="target.avatar" />
              <span v-else>{{ (target.nickname || target.username)[0] }}</span>
            </div>
            <span class="chat-name">{{ target.nickname || target.username }}</span>
          </router-link>
          <div class="header-right">
            <!-- 联系人下拉按钮 -->
            <div class="contacts-dropdown" v-if="contacts.length > 1">
              <button class="dropdown-btn" @click="showContacts = !showContacts">👥</button>
              <div class="dropdown-list" v-if="showContacts">
                <div
                  v-for="c in visibleContacts" :key="c.id"
                  class="dropdown-item"
                  :class="{ active: c.id === target.id, unread: c._unread }"
                >
                  <div class="di-left" @click="switchTo(c); showContacts = false">
                    <div class="di-avatar">
                      <img v-if="c.avatar" :src="c.avatar" />
                      <span v-else>{{ (c.nickname || c.username)[0] }}</span>
                    </div>
                    <span class="di-name">
                      {{ c.nickname || c.username }}
                      <small v-if="c._pinned" class="pin-badge">📌</small>
                    </span>
                    <i class="unread-dot" v-if="c._unread"></i>
                  </div>
                  <button class="pin-btn" @click.stop="togglePin(c)" :title="c._pinned ? '取消置顶' : '置顶'">
                    {{ c._pinned ? '📌' : '📍' }}
                  </button>
                </div>
                <div class="dropdown-expand" v-if="contacts.length > MAX_SHOW" @click="showAll = !showAll">
                  {{ showAll ? '收起 ▲' : `展开全部 ${contacts.length} 人 ▼` }}
                </div>
              </div>
            </div>
            <button class="chat-close" @click="$emit('close')">✕</button>
          </div>
        </div>

        <!-- Messages -->
        <div class="chat-msgs" ref="msgList">
          <div class="chat-empty" v-if="!msgs.length">打个招呼开始聊天吧 👋</div>
          <div v-for="m in msgs" :key="m.id" class="chat-msg" :class="{ mine: m.sender_id === authStore.userId }">
            <div class="msg-bubble">{{ m.content }}</div>
            <div class="msg-time">{{ fmtTime(m.created_at) }}</div>
          </div>
        </div>

        <!-- Input -->
        <div class="chat-input">
          <input v-model="text" placeholder="输入消息..." @keyup.enter="send" />
          <button @click="send" :disabled="!text.trim()">发送</button>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup>
import { ref, computed, watch, nextTick, onUnmounted } from 'vue'
import { useAuthStore } from '../stores/auth'
import api from '../utils/api'

const props = defineProps({ target: Object, contacts: { type: Array, default: () => [] } })
const emit = defineEmits(['close', 'switch'])

const authStore = useAuthStore()
const msgs = ref([])
const text = ref('')
const msgList = ref(null)
const showContacts = ref(false)
const showAll = ref(false)
const MAX_SHOW = 5
let pollTimer = null
const visibleContacts = computed(() => showAll.value ? props.contacts : props.contacts.slice(0, MAX_SHOW))

function switchTo(c) {
  if (c.id === props.target?.id) return
  emit('switch', c)
}

function togglePin(c) {
  const key = `chat_pins_${authStore.userId}`
  let pins = JSON.parse(localStorage.getItem(key) || '[]')
  if (pins.includes(c.id)) pins = pins.filter(id => id !== c.id)
  else pins.push(c.id)
  localStorage.setItem(key, JSON.stringify(pins))
  c._pinned = !c._pinned
}

async function loadMsgs() {
  if (!props.target?.id) return
  try {
    msgs.value = await api.get(`/chat/${props.target.id}`)
    await nextTick()
    scrollBottom()
  } catch {}
}

function scrollBottom() {
  if (msgList.value) msgList.value.scrollTop = msgList.value.scrollHeight
}

async function send() {
  if (!text.value.trim() || !props.target?.id) return
  try {
    const m = await api.post(`/chat/${props.target.id}`, { content: text.value.trim() })
    msgs.value.push(m)
    text.value = ''
    await nextTick()
    scrollBottom()
  } catch {}
}

function fmtTime(t) {
  if (!t) return ''
  const d = new Date(t), now = new Date(), diff = now - d
  if (diff < 6e4) return '刚刚'
  if (diff < 36e5) return Math.floor(diff / 6e4) + '分钟前'
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  if (d >= today) return String(d.getHours()).padStart(2,'0') + ':' + String(d.getMinutes()).padStart(2,'0')
  return (d.getMonth()+1) + '/' + d.getDate() + ' ' + String(d.getHours()).padStart(2,'0') + ':' + String(d.getMinutes()).padStart(2,'0')
}

watch(() => props.target, (t) => {
  clearInterval(pollTimer)
  if (t) { loadMsgs(); pollTimer = setInterval(loadMsgs, 5000) }
  else { msgs.value = [] }
}, { immediate: true })

onUnmounted(() => clearInterval(pollTimer))
</script>

<style scoped>
.chat-overlay { position: fixed; inset: 0; z-index: 500; background: rgba(0,0,0,0.2); display: flex; justify-content: flex-end; }
.chat-panel { width: 370px; max-width: 100vw; height: 100vh; background: #fff; display: flex; flex-direction: column; box-shadow: -4px 0 30px rgba(0,0,0,0.1); animation: slideIn .2s ease; }
@keyframes slideIn { from { transform: translateX(100%); } to { transform: translateX(0); } }

/* Header */
.chat-header { display: flex; align-items: center; padding: 12px 16px; border-bottom: 1px solid #f0f0f0; flex-shrink: 0; gap: 10px; }
.chat-user { display: flex; align-items: center; gap: 8px; text-decoration: none; flex-shrink: 0; }
.chat-avatar {
  width: 34px; height: 34px; border-radius: 50%; overflow: hidden; display: flex; align-items: center; justify-content: center;
  background: linear-gradient(135deg, #ff6b81, #ffd93d); font-size: 14px; color: #fff; font-weight: 600;
}
.chat-avatar img { width: 100%; height: 100%; object-fit: cover; }
.chat-name { font-size: 14px; font-weight: 600; color: #1d1d1f; text-decoration: none; white-space: nowrap; }
.chat-name:hover { color: #ff6b81; }

/* 右侧：联系人下拉 + 关闭 */
.header-right { display: flex; align-items: center; gap: 4px; margin-left: auto; position: relative; }
.contacts-dropdown { position: relative; }
.dropdown-btn { border: none; background: #f5f5f7; border-radius: 50%; width: 32px; height: 32px; font-size: 14px; cursor: pointer; display: flex; align-items: center; justify-content: center; }
.dropdown-btn:hover { background: #e8e8ec; }
.dropdown-list {
  position: absolute; top: 38px; right: 0; z-index: 10;
  background: #fff; border-radius: 14px; box-shadow: 0 8px 30px rgba(0,0,0,0.12);
  min-width: 180px; max-height: 280px; overflow-y: auto; padding: 4px;
}
.dropdown-item {
  display: flex; align-items: center; border-radius: 10px;
  cursor: pointer; position: relative; transition: .1s; padding: 2px 4px;
}
.dropdown-item:hover { background: #f5f5f7; }
.di-left { display: flex; align-items: center; gap: 10px; flex: 1; padding: 6px; border-radius: 10px; }
.dropdown-item.active .di-left { background: rgba(255,107,129,0.06); }
.di-avatar {
  width: 32px; height: 32px; border-radius: 50%; overflow: hidden; flex-shrink: 0;
  display: flex; align-items: center; justify-content: center;
  background: linear-gradient(135deg, #e0e0e0, #f0f0f0); font-size: 13px; color: #888; font-weight: 600;
}
.di-avatar img { width: 100%; height: 100%; object-fit: cover; }
.di-name { font-size: 13px; color: #333; flex: 1; }
.dropdown-item .unread-dot { position: static; width: 8px; height: 8px; border-radius: 50%; background: #ff3b30; flex-shrink: 0; }
.pin-btn { border: none; background: none; font-size: 13px; cursor: pointer; padding: 4px; border-radius: 6px; opacity: 0; transition: .15s; }
.dropdown-item:hover .pin-btn { opacity: 0.6; }
.pin-btn:hover { opacity: 1 !important; background: #f0f0f0; }
.pin-badge { font-size: 10px; }
.dropdown-expand { text-align: center; padding: 8px; font-size: 12px; color: #ff6b81; cursor: pointer; border-top: 1px solid #f0f0f0; margin-top: 2px; }
.dropdown-expand:hover { color: #e55a6f; }
.chat-close { border: none; background: none; font-size: 16px; cursor: pointer; color: #bbb; padding: 2px 6px; flex-shrink: 0; }
.chat-close:hover { color: #333; }

/* 消息区 */
.chat-msgs { flex: 1; overflow-y: auto; padding: 16px; display: flex; flex-direction: column; gap: 10px; }
.chat-empty { text-align: center; padding: 40px 0; color: #ccc; font-size: 14px; }
.chat-msg { display: flex; flex-direction: column; max-width: 75%; }
.chat-msg.mine { align-self: flex-end; }
.msg-bubble { padding: 10px 14px; border-radius: 18px; font-size: 14px; line-height: 1.5; word-break: break-word; background: #f0f0f5; color: #333; }
.chat-msg.mine .msg-bubble { background: linear-gradient(135deg, #ff6b81, #ff4471); color: #fff; }
.msg-time { font-size: 10px; color: #ccc; margin-top: 2px; }
.chat-msg.mine .msg-time { text-align: right; }

/* 输入 */
.chat-input { display: flex; gap: 8px; padding: 12px 16px; border-top: 1px solid #f0f0f0; flex-shrink: 0; }
.chat-input input { flex: 1; padding: 9px 14px; border: 1px solid #eee; border-radius: 20px; font-size: 13px; outline: none; }
.chat-input input:focus { border-color: #ff6b81; }
.chat-input button { padding: 8px 18px; border: none; border-radius: 18px; background: #ff6b81; color: #fff; font-size: 13px; cursor: pointer; }
.chat-input button:disabled { opacity: 0.4; }

@media (max-width: 767px) { .chat-panel { width: 100%; } }
</style>
