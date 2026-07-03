<template>
  <div class="auth-page">
    <!-- 背景装饰 -->
    <div class="bg-decor">
      <div class="blob b1"></div>
      <div class="blob b2"></div>
      <div class="blob b3"></div>
      <div class="stars">
        <span v-for="i in 12" :key="i" :style="{ left: rand(i,1)+'%', top: rand(i,2)+'%', animationDelay: rand(i,3)+'s' }">✦</span>
      </div>
    </div>

    <!-- 卡片 -->
    <div class="auth-card">
      <div class="card-header">
        <div class="logo-circle">
          <span class="logo-text">节</span>
        </div>
        <h1>节点空间</h1>
        <p>记录你的创作 · 连接有趣灵魂</p>
      </div>

      <div class="card-body">
        <!-- 快速登录 -->
        <div class="quick-accounts" v-if="!showForm">
          <p class="quick-hint">选择一个账号登录体验</p>
          <div class="account-list">
            <button v-for="acc in quickAccounts" :key="acc.username" @click="quickLogin(acc)" class="account-btn">
              <div class="acc-avatar" :style="{ background: acc.color }">
                {{ acc.nickname[0] }}
              </div>
              <div class="acc-info">
                <span class="acc-name">{{ acc.nickname }}</span>
                <span class="acc-role">{{ acc.role }}</span>
              </div>
              <span class="acc-arrow">→</span>
            </button>
          </div>
          <button class="toggle-link" @click="showForm = true">使用其他账号登录</button>
        </div>

        <!-- 表单 -->
        <div class="form-login" v-else>
          <div class="field">
            <div class="field-icon">👤</div>
            <input v-model="form.username" placeholder="用户名" maxlength="20" @keyup.enter="handleLogin" autofocus />
          </div>
          <div class="field">
            <div class="field-icon">🔒</div>
            <input v-model="form.password" type="password" placeholder="密码" @keyup.enter="handleLogin" />
          </div>
          <button class="submit-btn" :disabled="loading" @click="handleLogin">
            <span v-if="loading" class="loading-dots">登录中<span class="d1">.</span><span class="d2">.</span><span class="d3">.</span></span>
            <span v-else>登 录</span>
          </button>
          <button class="toggle-link" @click="showForm = false">← 返回快速登录</button>
        </div>
      </div>

      <div class="card-footer">
        还没有账号？<router-link to="/register">立即注册 →</router-link>
      </div>
    </div>
  </div>
</template>

<script setup>
import { reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '../stores/auth'
import { ElMessage } from 'element-plus'
import api from '../utils/api'

const router = useRouter()
const authStore = useAuthStore()
const loading = ref(false)
const showForm = ref(false)
const form = reactive({ username: '', password: '' })

// 快速免密登录
const quickAccounts = [
  { username: 'zhangsan', password: '123456', nickname: '百世', role: '普通用户', color: 'linear-gradient(135deg, #ff6b81, #ffd93d)' },
  { username: 'lisi',     password: '123456', nickname: '李四', role: '普通用户', color: 'linear-gradient(135deg, #6bc5ff, #007aff)' },
  { username: 'xiaomei',  password: '123456', nickname: '旗孔如风', role: '普通用户', color: 'linear-gradient(135deg, #a78bfa, #7c5cfc)' },
]

function rand(seed, type) {
  const x = Math.sin(seed * 127.1 + type * 311.7) * 43758.5453
  return Math.floor((x - Math.floor(x)) * 100)
}

async function quickLogin(acc) {
  loading.value = true
  try {
    const res = await api.post('/auth/login', { username: acc.username, password: acc.password })
    authStore.setAuth(res.token, res.user)
    ElMessage.success(`欢迎回来，${res.user.nickname}！`)
    router.push('/')
  } catch (e) {
    ElMessage.error(e.response?.data?.error || '登录失败')
  } finally { loading.value = false }
}

async function handleLogin() {
  if (!form.username.trim() || !form.password) return ElMessage.warning('请输入用户名和密码')
  loading.value = true
  try {
    const res = await api.post('/auth/login', { username: form.username.trim(), password: form.password })
    authStore.setAuth(res.token, res.user)
    ElMessage.success(`欢迎回来，${res.user.nickname}！`)
    router.push('/')
  } catch (e) {
    ElMessage.error(e.response?.data?.error || '登录失败，请检查用户名和密码')
  } finally { loading.value = false }
}
</script>

<style scoped>
.auth-page {
  display: flex; align-items: center; justify-content: center;
  min-height: 100vh; position: relative; overflow: hidden;
  background: linear-gradient(135deg, #fce4ec 0%, #f8f5fa 30%, #e8f0fe 60%, #f5f0fa 100%);
}

.bg-decor { position: absolute; inset: 0; pointer-events: none; overflow: hidden; }
.blob {
  position: absolute; border-radius: 50%; filter: blur(80px); opacity: 0.35;
  animation: float 8s ease-in-out infinite;
}
.b1 { width: 400px; height: 400px; background: #ffc6d9; top: -10%; right: -5%; animation-delay: 0s; }
.b2 { width: 300px; height: 300px; background: #c6d9ff; bottom: -8%; left: -5%; animation-delay: -3s; }
.b3 { width: 250px; height: 250px; background: #e8c6ff; top: 40%; left: 50%; animation-delay: -5s; }
@keyframes float {
  0%, 100% { transform: translate(0, 0) scale(1); }
  33% { transform: translate(30px, -30px) scale(1.05); }
  66% { transform: translate(-20px, 20px) scale(0.95); }
}

.stars { position: absolute; inset: 0; }
.stars span {
  position: absolute; font-size: 14px; color: rgba(255,107,129,0.2);
  animation: twinkle 3s ease-in-out infinite;
}
@keyframes twinkle {
  0%, 100% { opacity: 0.2; transform: scale(1); }
  50% { opacity: 0.6; transform: scale(1.3); }
}

.auth-card {
  position: relative; z-index: 1; width: 420px; 
  background: rgba(255,255,255,0.78);
  backdrop-filter: blur(30px) saturate(180%);
  -webkit-backdrop-filter: blur(30px) saturate(180%);
  border-radius: 24px; border: 1px solid rgba(255,255,255,0.6);
  box-shadow: 0 20px 60px rgba(0,0,0,0.08), 0 0 0 1px rgba(255,255,255,0.5);
  padding: 40px 36px 28px;
}

.card-header { text-align: center; margin-bottom: 28px; }
.logo-circle {
  width: 64px; height: 64px; margin: 0 auto 16px; border-radius: 18px;
  background: linear-gradient(135deg, #ff6b81, #ffa8cc);
  box-shadow: 0 8px 24px rgba(255,107,129,0.35);
  display: flex; align-items: center; justify-content: center;
  animation: logoPulse 3s ease-in-out infinite;
}
@keyframes logoPulse {
  0%, 100% { box-shadow: 0 8px 24px rgba(255,107,129,0.35); }
  50% { box-shadow: 0 12px 36px rgba(255,107,129,0.55); }
}
.logo-text { font-size: 28px; color: #fff; font-weight: 800; }
.card-header h1 { font-size: 26px; font-weight: 700; color: #1d1d1f; margin-bottom: 6px; }
.card-header p { font-size: 13px; color: #999; }

/* 快速登录 */
.quick-accounts { text-align: center; }
.quick-hint { font-size: 12px; color: #aaa; margin-bottom: 14px; }
.account-list { display: flex; flex-direction: column; gap: 10px; margin-bottom: 16px; }
.account-btn {
  display: flex; align-items: center; gap: 12px; width: 100%; padding: 14px 16px;
  border: 1px solid #f0f0f0; border-radius: 14px; background: rgba(255,255,255,0.65);
  cursor: pointer; transition: all 0.2s; text-align: left;
}
.account-btn:hover {
  background: rgba(255,107,129,0.04); border-color: #ffc6d9;
  transform: translateX(4px); box-shadow: 0 4px 12px rgba(0,0,0,0.04);
}
.acc-avatar {
  width: 40px; height: 40px; border-radius: 50%; display: flex; align-items: center;
  justify-content: center; font-size: 16px; color: #fff; font-weight: 700; flex-shrink: 0;
}
.acc-info { flex: 1; display: flex; flex-direction: column; }
.acc-name { font-size: 14px; font-weight: 600; color: #1d1d1f; }
.acc-role { font-size: 11px; color: #bbb; margin-top: 1px; }
.acc-arrow { font-size: 16px; color: #ccc; transition: 0.2s; }
.account-btn:hover .acc-arrow { color: #ff6b81; transform: translateX(3px); }

/* 表单 */
.form-login { text-align: center; }
.field { position: relative; margin-bottom: 16px; }
.field-icon {
  position: absolute; left: 16px; top: 50%; transform: translateY(-50%);
  font-size: 16px; z-index: 1; pointer-events: none;
}
.field input {
  width: 100%; height: 48px; padding: 0 16px 0 44px;
  border: 2px solid #eee; border-radius: 12px;
  font-size: 15px; color: #333; outline: none; background: rgba(255,255,255,0.7);
  transition: all 0.25s;
}
.field input:focus { border-color: #ff6b81; background: #fff; box-shadow: 0 0 0 4px rgba(255,107,129,0.08); }
.field input::placeholder { color: #d0d0d0; }

.submit-btn {
  width: 100%; height: 48px; border: none; border-radius: 14px;
  background: linear-gradient(135deg, #ff6b81, #ff4471);
  color: #fff; font-size: 16px; font-weight: 600; letter-spacing: 4px;
  cursor: pointer; transition: all 0.25s; margin-top: 4px;
  box-shadow: 0 4px 16px rgba(255,107,129,0.3);
}
.submit-btn:hover { transform: translateY(-1px); box-shadow: 0 8px 24px rgba(255,107,129,0.4); }
.submit-btn:active { transform: scale(0.98); }
.submit-btn:disabled { opacity: 0.7; cursor: wait; }

.loading-dots .d1 { animation: dotBlink 1.4s infinite 0s; }
.loading-dots .d2 { animation: dotBlink 1.4s infinite .2s; }
.loading-dots .d3 { animation: dotBlink 1.4s infinite .4s; }
@keyframes dotBlink { 0%,80%,100%{opacity:0} 40%{opacity:1} }

.toggle-link {
  display: block; margin: 16px auto 0; padding: 6px 16px;
  border: none; border-radius: 20px; background: none;
  color: #bbb; font-size: 12px; cursor: pointer; transition: 0.2s;
}
.toggle-link:hover { color: #ff6b81; }

.card-footer {
  text-align: center; margin-top: 20px; padding-top: 16px;
  border-top: 1px solid #f5f5f5; font-size: 13px; color: #aaa;
}
.card-footer a { color: #ff6b81; text-decoration: none; font-weight: 600; margin-left: 4px; }
.card-footer a:hover { text-decoration: underline; }

</style>
