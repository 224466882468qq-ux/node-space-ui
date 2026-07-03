<template>
  <div class="auth-page">
    <div class="bg-decor">
      <div class="blob b1"></div>
      <div class="blob b2"></div>
    </div>

    <div class="auth-card">
      <div class="card-header">
        <div class="logo-circle">
          <span class="logo-text">+</span>
        </div>
        <h1>加入节点空间</h1>
        <p>创建账号，开启创作之旅</p>
      </div>

      <div class="form-login">
        <div class="field">
          <div class="field-icon">👤</div>
          <input v-model="form.username" placeholder="用户名（2-20位）" maxlength="20" />
        </div>
        <div class="field">
          <div class="field-icon">✨</div>
          <input v-model="form.nickname" placeholder="昵称（选填）" maxlength="20" />
        </div>
        <div class="field">
          <div class="field-icon">🔒</div>
          <input v-model="form.password" type="password" placeholder="密码（至少6位）" />
        </div>
        <div class="field">
          <div class="field-icon">🔒</div>
          <input v-model="form.confirmPassword" type="password" placeholder="确认密码" @keyup.enter="handleRegister" />
        </div>

        <button class="submit-btn" :disabled="loading" @click="handleRegister">
          <span v-if="loading" class="loading-dots">注册中<span class="d1">.</span><span class="d2">.</span><span class="d3">.</span></span>
          <span v-else>注 册</span>
        </button>
      </div>

      <div class="card-footer">
        已有账号？<router-link to="/login">立即登录 →</router-link>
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
const form = reactive({ username: '', nickname: '', password: '', confirmPassword: '' })

async function handleRegister() {
  if (!form.username.trim()) return ElMessage.warning('请输入用户名')
  if (form.username.trim().length < 2) return ElMessage.warning('用户名至少2位')
  if (!form.password || form.password.length < 6) return ElMessage.warning('密码至少6位')
  if (form.password !== form.confirmPassword) return ElMessage.warning('两次密码不一致')

  loading.value = true
  try {
    await api.post('/auth/register', {
      username: form.username.trim(),
      nickname: form.nickname.trim() || form.username.trim(),
      password: form.password
    })

    // 注册成功后自动登录
    const res = await api.post('/auth/login', {
      username: form.username.trim(),
      password: form.password
    })
    authStore.setAuth(res.token, res.user)
    ElMessage.success('注册成功！欢迎加入节点空间')
    router.push('/')
  } catch (e) {
    ElMessage.error(e.response?.data?.error || '注册失败，请重试')
  } finally { loading.value = false }
}
</script>

<style scoped>
.auth-page {
  display: flex; align-items: center; justify-content: center;
  min-height: 100vh; position: relative; overflow: hidden;
  background: linear-gradient(135deg, #f0e6ff 0%, #f8f5fa 30%, #e8f0fe 60%, #fce4ec 100%);
}
.bg-decor { position: absolute; inset: 0; pointer-events: none; overflow: hidden; }
.blob {
  position: absolute; border-radius: 50%; filter: blur(80px); opacity: 0.3;
  animation: float 8s ease-in-out infinite;
}
.b1 { width: 350px; height: 350px; background: #e8c6ff; top: -5%; right: -5%; }
.b2 { width: 280px; height: 280px; background: #ffd3c6; bottom: -5%; left: -5%; animation-delay: -4s; }
@keyframes float {
  0%, 100% { transform: translate(0, 0) scale(1); }
  50% { transform: translate(-20px, 20px) scale(1.05); }
}

.auth-card {
  position: relative; z-index: 1; width: 420px; max-width: 94vw;
  background: rgba(255,255,255,0.78);
  backdrop-filter: blur(30px) saturate(180%);
  -webkit-backdrop-filter: blur(30px) saturate(180%);
  border-radius: 24px; border: 1px solid rgba(255,255,255,0.6);
  box-shadow: 0 20px 60px rgba(0,0,0,0.08), 0 0 0 1px rgba(255,255,255,0.5);
  padding: 36px 36px 24px;
}

.card-header { text-align: center; margin-bottom: 24px; }
.logo-circle {
  width: 60px; height: 60px; margin: 0 auto 14px; border-radius: 16px;
  background: linear-gradient(135deg, #a78bfa, #7c5cfc);
  box-shadow: 0 8px 24px rgba(124,92,252,0.35);
  display: flex; align-items: center; justify-content: center;
}
.logo-text { font-size: 30px; color: #fff; font-weight: 800; }
.card-header h1 { font-size: 24px; font-weight: 700; color: #1d1d1f; margin-bottom: 4px; }
.card-header p { font-size: 13px; color: #999; }

.form-login { text-align: center; }
.field { position: relative; margin-bottom: 14px; }
.field-icon {
  position: absolute; left: 16px; top: 50%; transform: translateY(-50%);
  font-size: 15px; z-index: 1; pointer-events: none;
}
.field input {
  width: 100%; height: 46px; padding: 0 16px 0 42px;
  border: 2px solid #eee; border-radius: 12px;
  font-size: 14px; color: #333; outline: none; background: rgba(255,255,255,0.7);
  transition: all 0.25s;
}
.field input:focus { border-color: #a78bfa; background: #fff; box-shadow: 0 0 0 4px rgba(167,139,250,0.08); }
.field input::placeholder { color: #d0d0d0; }

.submit-btn {
  width: 100%; height: 48px; border: none; border-radius: 14px;
  background: linear-gradient(135deg, #a78bfa, #7c5cfc);
  color: #fff; font-size: 16px; font-weight: 600; letter-spacing: 4px;
  cursor: pointer; transition: all 0.25s; margin-top: 4px;
  box-shadow: 0 4px 16px rgba(124,92,252,0.3);
}
.submit-btn:hover { transform: translateY(-1px); box-shadow: 0 8px 24px rgba(124,92,252,0.4); }
.submit-btn:active { transform: scale(0.98); }
.submit-btn:disabled { opacity: 0.7; cursor: wait; }

.loading-dots .d1 { animation: dotBlink 1.4s infinite 0s; }
.loading-dots .d2 { animation: dotBlink 1.4s infinite .2s; }
.loading-dots .d3 { animation: dotBlink 1.4s infinite .4s; }
@keyframes dotBlink { 0%,80%,100%{opacity:0} 40%{opacity:1} }

.card-footer {
  text-align: center; margin-top: 18px; padding-top: 14px;
  border-top: 1px solid #f5f5f5; font-size: 13px; color: #aaa;
}
.card-footer a { color: #a78bfa; text-decoration: none; font-weight: 600; margin-left: 4px; }
.card-footer a:hover { text-decoration: underline; }

@media (max-width: 480px) {
  .auth-card { padding: 24px 20px 18px; border-radius: 20px; }
  .card-header h1 { font-size: 20px; }
}
</style>
