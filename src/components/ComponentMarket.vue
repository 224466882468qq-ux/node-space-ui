<template>
  <div class="market">
    <div class="market-hero">
      <h2>🧩 组件市场</h2>
      <p class="sub">为你的空间添加各种功能组件，拖拽排序，一键安装</p>
    </div>

    <!-- 分类筛选 -->
    <div class="filter-row">
      <button v-for="cat in categories" :key="cat" @click="activeCat = cat"
        :class="{ active: activeCat === cat }" class="filter-btn">{{ cat }}</button>
    </div>

    <!-- 组件网格 -->
    <div class="grid">
      <div class="card" v-for="c in filteredComponents" :key="c.key"
        :class="{ installed: myPlugins.includes(c.key), implemented: c.implemented }">
        <div class="card-badge" v-if="myPlugins.includes(c.key)">已安装</div>
        <div class="card-badge dev" v-else-if="!c.implemented">开发中</div>
        <div class="card-icon">{{ c.icon }}</div>
        <div class="card-body">
          <h4>{{ c.name }}</h4>
          <p>{{ c.desc }}</p>
          <span class="card-cat">{{ c.category }}</span>
        </div>
        <div class="card-actions">
          <button v-if="!myPlugins.includes(c.key)" @click="install(c)"
            :disabled="!c.implemented" class="install-btn">
            {{ c.implemented ? '+ 安装' : '即将上线' }}
          </button>
          <template v-else>
            <button class="config-btn" @click="$emit('configure', c.key)" v-if="['music'].includes(c.key)">⚙️ 配置</button>
            <button class="uninstall-btn" @click="uninstall(c)">卸载</button>
          </template>
        </div>
      </div>
    </div>

    <!-- 未登录提示 -->
    <div class="login-hint" v-if="!authStore.isLoggedIn">
      <div class="hint-icon">🔒</div>
      <p>登录后即可安装使用组件</p>
      <router-link to="/login" class="hint-btn">立即登录</router-link>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useAuthStore } from '../stores/auth'
import { ElMessage } from 'element-plus'
import api from '../utils/api'

const emit = defineEmits(['configure'])
const authStore = useAuthStore()
const components = ref([])
const myPlugins = ref([])
const activeCat = ref('全部')

const categories = computed(() => {
  const cats = new Set(components.value.map(c => c.category))
  return ['全部', ...Array.from(cats)]
})

const filteredComponents = computed(() => {
  if (activeCat.value === '全部') return components.value
  return components.value.filter(c => c.category === activeCat.value)
})

onMounted(async () => {
  try {
    const catalog = await api.get('/plugins')
    components.value = catalog || []
  } catch (e) { console.error('Load catalog:', e) }
  if (authStore.isLoggedIn) {
    try { myPlugins.value = await api.get(`/plugins/user/${authStore.userId}`) } catch {}
  }
})

async function install(c) {
  try {
    await api.post(`/plugins/user/${authStore.userId}`, { pluginKey: c.key })
    myPlugins.value = [...myPlugins.value, c.key]
    ElMessage.success(`${c.name} 已安装`)
    // 通知 App.vue 刷新插件列表
    window.dispatchEvent(new CustomEvent('plugins-changed'))
  } catch { ElMessage.error('安装失败') }
}

async function uninstall(c) {
  try {
    await api.delete(`/plugins/user/${authStore.userId}/${c.key}`)
    myPlugins.value = myPlugins.value.filter(k => k !== c.key)
    ElMessage.success(`${c.name} 已卸载`)
    window.dispatchEvent(new CustomEvent('plugins-changed'))
  } catch { ElMessage.error('卸载失败') }
}
</script>

<style scoped>
.market { max-width: 800px; margin: 0 auto; }
.market-hero { margin-bottom: 20px; }
.market-hero h2 { font-size: 24px; font-weight: 700; }
.sub { font-size: 13px; color: #999; margin-top: 4px; }

/* 分类筛选 */
.filter-row { display: flex; gap: 8px; margin-bottom: 20px; flex-wrap: wrap; }
.filter-btn {
  padding: 6px 16px; border: 1px solid #eee; border-radius: 20px; background: #fff;
  font-size: 12px; cursor: pointer; color: #666; transition: .2s;
}
.filter-btn:hover { border-color: #ff6b81; color: #ff6b81; }
.filter-btn.active { background: #ff6b81; color: #fff; border-color: #ff6b81; }

/* 组件网格 */
.grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); gap: 14px; }
.card {
  background: #fff; border-radius: 16px; padding: 20px; position: relative;
  box-shadow: 0 1px 6px rgba(0,0,0,0.04); border: 1px solid #f0f0f0;
  transition: all .25s ease; display: flex; flex-direction: column; gap: 10px;
}
.card:hover { transform: translateY(-2px); box-shadow: 0 6px 20px rgba(0,0,0,0.08); border-color: #ffd0d8; }
.card.installed { border-color: #ff6b81; background: rgba(255,107,129,0.015); }
.card-badge {
  position: absolute; top: 10px; right: 10px; font-size: 10px; padding: 2px 10px;
  border-radius: 10px; background: rgba(52,199,89,0.1); color: #34C759; font-weight: 600;
}
.card-badge.dev { background: rgba(255,149,0,0.1); color: #FF9500; }
.card-icon { font-size: 36px; text-align: center; padding: 8px 0; }
.card-body h4 { font-size: 14px; font-weight: 600; margin-bottom: 4px; }
.card-body p { font-size: 12px; color: #999; line-height: 1.5; margin-bottom: 6px; }
.card-cat {
  display: inline-block; font-size: 10px; padding: 1px 8px; border-radius: 8px;
  background: #f5f5f7; color: #aaa;
}
.card-actions { display: flex; gap: 8px; margin-top: auto; }
.install-btn {
  flex: 1; padding: 8px; border: none; border-radius: 10px; cursor: pointer;
  background: linear-gradient(135deg, #ff6b81, #ff4471); color: #fff; font-size: 13px; font-weight: 600;
  transition: .2s;
}
.install-btn:hover:not(:disabled) { transform: scale(1.02); box-shadow: 0 4px 12px rgba(255,107,129,0.3); }
.install-btn:disabled { background: #ddd; color: #aaa; cursor: not-allowed; }
.config-btn {
  flex: 1; padding: 8px; border: 1px solid #ddd; border-radius: 10px; cursor: pointer;
  background: #fff; color: #555; font-size: 12px; transition: .2s;
}
.config-btn:hover { border-color: #ff6b81; color: #ff6b81; }
.uninstall-btn {
  padding: 8px 14px; border: none; border-radius: 10px; cursor: pointer;
  background: none; color: #ccc; font-size: 12px; transition: .2s;
}
.uninstall-btn:hover { color: #ef4444; background: rgba(239,68,68,0.05); }

/* 未登录 */
.login-hint { text-align: center; padding: 60px 20px; color: #999; }
.hint-icon { font-size: 48px; margin-bottom: 12px; }
.hint-btn {
  display: inline-block; padding: 10px 32px; margin-top: 12px; background: #ff6b81;
  color: #fff; border-radius: 22px; text-decoration: none; font-size: 14px; font-weight: 600;
}
.hint-btn:hover { background: #e55a6f; }

@media (max-width: 767px) {
  .grid { grid-template-columns: 1fr; }
  .market-hero h2 { font-size: 20px; }
}
</style>
