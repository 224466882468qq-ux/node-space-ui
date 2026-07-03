<template>
  <div class="store">
    <h2>🧩 插件市场</h2>
    <p class="sub">给你的空间添加各种功能模块</p>
    <div class="grid">
      <div class="card" v-for="p in plugins" :key="p.key" :class="{ on: myPlugins.includes(p.key) }">
        <div class="icon">{{ p.name.slice(0,2) }}</div>
        <div class="info">
          <h4>{{ p.name }} <span class="status" v-if="hiddenPlugins.includes(p.key)">已隐藏</span></h4>
          <p>{{ p.desc }}</p>
        </div>
        <div class="btns" v-if="authStore.isLoggedIn">
          <button v-if="!myPlugins.includes(p.key)" @click="toggle(p.key)">安装</button>
          <template v-else>
            <button class="hide-btn" @click="toggleHide(p.key)">
              {{ hiddenPlugins.includes(p.key) ? '显示' : '隐藏' }}
            </button>
            <button class="del-btn" @click="toggle(p.key)">卸载</button>
          </template>
        </div>
      </div>
    </div>
    <div class="login-hint" v-if="!authStore.isLoggedIn">
      <router-link to="/login">登录</router-link>后可以安装插件
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { useAuthStore } from '../stores/auth'
import { ElMessage } from 'element-plus'
import api from '../utils/api'
const authStore = useAuthStore()
const plugins = ref([])
const myPlugins = ref([])
const hiddenPlugins = ref(JSON.parse(localStorage.getItem('hidden_plugins') || '[]'))

onMounted(async () => {
  try { plugins.value = await api.get('/plugins') } catch {}
  if (authStore.isLoggedIn) try { myPlugins.value = await api.get(`/plugins/user/${authStore.userId}`) } catch {}
})

async function toggle(key) {
  try {
    if (myPlugins.value.includes(key)) {
      await api.delete(`/plugins/user/${authStore.userId}/${key}`)
      myPlugins.value = myPlugins.value.filter(k => k !== key)
      hiddenPlugins.value = hiddenPlugins.value.filter(k => k !== key)
      saveHidden()
      ElMessage.success('已卸载')
    } else {
      await api.post(`/plugins/user/${authStore.userId}`, { pluginKey: key })
      myPlugins.value = [...myPlugins.value, key]
      hiddenPlugins.value = hiddenPlugins.value.filter(k => k !== key)
      saveHidden()
      ElMessage.success('已安装')
    }
    // 强制同步：立即通知 App.vue 更新
    window.dispatchEvent(new CustomEvent('plugins-changed'))
  } catch { ElMessage.error('操作失败') }
}

async function toggleHide(key) {
  if (hiddenPlugins.value.includes(key)) {
    hiddenPlugins.value = hiddenPlugins.value.filter(k => k !== key)
  } else {
    hiddenPlugins.value = [...hiddenPlugins.value, key]
  }
  saveHidden()
}

async function savePluginLayout() {
  try {
    await api.put(`/plugins/user/${authStore.userId}/data/layout`, {
      data: { hidden: hiddenPlugins.value, order: JSON.parse(localStorage.getItem(`plugin_order_${authStore.userId}`) || '[]') }
    })
  } catch {}
}

function saveHidden() {
  localStorage.setItem('hidden_plugins', JSON.stringify(hiddenPlugins.value))
  savePluginLayout()
  window.dispatchEvent(new CustomEvent('plugins-changed'))
}
</script>

<style scoped>
.store { max-width: 640px; margin: 0 auto; }
.store h2 { font-size: 22px; }
.sub { color: #999; font-size: 13px; margin-bottom: 20px; }
.grid { display: flex; flex-direction: column; gap: 10px; }
.card { display: flex; align-items: center; gap: 14px; padding: 16px; background: #fff; border-radius: 14px; box-shadow: var(--shadow); }
.card.on { border: 2px solid #ff6b81; background: rgba(255,107,129,0.02); }
.icon { font-size: 28px; width: 44px; text-align: center; }
.info { flex: 1; } .info h4 { font-size: 14px; } .info p { font-size: 11px; color: #999; }
.btns { display: flex; gap: 6px; flex-shrink: 0; }
button { padding: 6px 14px; border: none; border-radius: 14px; font-size: 11px; cursor: pointer; }
button { background: #ff6b81; color: #fff; }
.hide-btn { background: #f0f0f0; color: #888; }
.hide-btn:hover { background: #e0e0e0; }
.del-btn { background: none; color: #ccc; font-size: 11px; padding: 4px 8px; }
.del-btn:hover { color: #ef4444; }
.status { font-size: 10px; color: #ff9800; font-weight: 400; margin-left: 6px; }
.login-hint { text-align: center; padding: 30px; color: #999; }
.login-hint a { color: #ff6b81; }
</style>
