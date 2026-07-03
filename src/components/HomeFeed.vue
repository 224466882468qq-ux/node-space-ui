<template>
  <div class="feed">
    <!-- ═══ 统一导航容器 ═══ -->
    <div class="nav-shell">
      <!-- 主导航行 -->
      <div class="nav-row nav-main">
        <nav class="main-tabs">
          <button :class="{ active: feedMode === 'square' }" @click="switchMode('square')">
            <svg viewBox="0 0 24 24" class="tab-svg"><circle cx="12" cy="12" r="10"/><ellipse cx="12" cy="12" rx="4" ry="10"/><line x1="2" y1="12" x2="22" y2="12"/></svg>
            <span>广场</span>
          </button>
          <button :class="{ active: feedMode === 'friends' }" @click="switchMode('friends')">
            <svg viewBox="0 0 24 24" class="tab-svg"><circle cx="9" cy="7" r="4"/><path d="M1 21v-2a4 4 0 014-4h8a4 4 0 014 4v2"/><circle cx="18" cy="9" r="3"/><path d="M20 21v-2.5a4 4 0 00-2.5-3.75"/></svg>
            <span>好友</span>
          </button>
        </nav>
        <router-link to="/write" class="publish-cta">
          <svg viewBox="0 0 24 24" class="cta-svg"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 013 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>
          <span>发布</span>
        </router-link>
      </div>

      <!-- 内容类型行 -->
      <div class="nav-row nav-types">
        <button :class="{ active: feedType === '' }" @click="onTypeClick('')">全部</button>
        <button :class="{ active: feedType === 'moment' }" @click="onTypeClick('moment')">说说</button>
        <button :class="{ active: feedType === 'article' }" @click="onTypeClick('article')">日志</button>
        <button
          v-if="feedMode === 'square' && feedType === ''"
          class="cats-toggle" :class="{ open: catsOpen }"
          @click="catsOpen = !catsOpen"
        >
          <span>分类</span>
          <svg viewBox="0 0 24 24" class="toggle-arrow"><polyline points="6 9 12 15 18 9"/></svg>
        </button>
      </div>

      <!-- 兴趣分类行（广场 + 全部 + 手动展开） -->
      <transition name="slide">
        <div v-if="feedMode === 'square' && feedType === '' && catsOpen" class="nav-row nav-cats">
          <button
            v-for="cat in categories" :key="cat.value"
            :class="{ active: feedCategory === cat.value }"
            @click="selectCategory(cat.value)"
          >{{ cat.label }}</button>
        </div>
      </transition>
    </div>

    <!-- ═══ 内容 ═══ -->
    <div v-if="loading" class="loading">加载中...</div>
    <template v-else>
      <PostCard v-for="post in posts" :key="post.id" :post="post" @like="toggleLike(post)" @deleted="removePost" />
      <div class="empty" v-if="!posts.length">
        {{ feedMode === 'friends' ? '关注更多好友，看看他们的动态吧' : '还没有动态，' }}<router-link v-if="feedMode !== 'friends'" to="/write">发布第一条</router-link>
      </div>
      <div class="load-more" v-if="hasMore" @click="loadMore">加载更多</div>
    </template>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useAuthStore } from '../stores/auth'
import api from '../utils/api'
import { ElMessage } from 'element-plus'
import PostCard from './PostCard.vue'

const authStore = useAuthStore()
const feedMode = ref('square')

const modeType = ref({ square: '', friends: '' })
const feedType = computed({
  get: () => modeType.value[feedMode.value],
  set: (v) => { modeType.value[feedMode.value] = v }
})

const feedCategory = ref('')
const catsOpen = ref(false)

function onTypeClick(type) {
  if (type !== '') catsOpen = false   // 切到说说/日志时收起分类
  feedType.value = type
  loadPosts()
}
const categories = [
  { label: '🎬 剪辑', value: 'editing' },
  { label: '🏗️ 建模', value: 'modeling' },
  { label: '🎨 绘画', value: 'drawing' },
  { label: '📐 设计', value: 'design' },
  { label: '📷 摄影', value: 'photography' },
  { label: '🎵 音乐', value: 'music' },
]

const posts = ref([])
const loading = ref(false)
const page = ref(1)
const hasMore = ref(false)

function switchMode(mode) {
  feedMode.value = mode
  feedCategory.value = ''
  loadPosts()
}

function selectCategory(cat) {
  feedCategory.value = feedCategory.value === cat ? '' : cat
  loadPosts()
}

async function loadPosts() {
  loading.value = true; page.value = 1
  try {
    const params = { page: 1, type: feedType.value || undefined }
    if (feedMode.value === 'friends') params.following = 1
    if (feedCategory.value) params.category = feedCategory.value
    const res = await api.get('/posts', { params })
    posts.value = res.list; hasMore.value = res.list.length >= 10
  } catch (e) { console.error('loadPosts:', e); ElMessage.error('加载失败，请检查网络连接') }
  finally { loading.value = false }
}

const loadingMore = ref(false)
async function loadMore() {
  if (loadingMore.value) return
  loadingMore.value = true
  try {
    page.value++
    const params = { page: page.value, type: feedType.value || undefined }
    if (feedMode.value === 'friends') params.following = 1
    if (feedCategory.value) params.category = feedCategory.value
    const res = await api.get('/posts', { params })
    posts.value.push(...res.list)
    hasMore.value = res.list.length >= 10
  } catch (e) { console.error('loadMore:', e); page.value-- }
  finally { loadingMore.value = false }
}

const likingPosts = new Set()
async function toggleLike(post) {
  if (!authStore.isLoggedIn) return ElMessage.warning('请先登录')
  if (likingPosts.has(post.id)) return
  likingPosts.add(post.id)
  try {
    const res = await api.post(`/posts/${post.id}/like`)
    post.isLiked = res.liked
    post.likeCount = (post.likeCount || 0) + (res.liked ? 1 : -1)
  } catch (e) { console.error('toggleLike:', e); ElMessage.error('操作失败，请稍后再试') }
  finally { likingPosts.delete(post.id) }
}

function removePost(id) { posts.value = posts.value.filter(p => p.id !== id) }
onMounted(loadPosts)
</script>

<style scoped>
.feed { max-width: 640px; margin: 0 auto; }

/* ═══════════════════════════════════════
   统一导航容器
   ═══════════════════════════════════════ */
.nav-shell {
  position: sticky; top: 0; z-index: 50;
  margin-bottom: 18px; padding: 6px 0;
  background: rgba(255,255,255,0.72); backdrop-filter: blur(24px) saturate(1.6);
  -webkit-backdrop-filter: blur(24px) saturate(1.6);
  border-radius: 18px;
  border: 1px solid rgba(255,255,255,0.50);
  box-shadow:
    inset 0 1px 0 rgba(255,255,255,0.55),
    0 2px 4px rgba(0,0,0,0.02),
    0 6px 24px rgba(200,160,180,0.10);
  overflow: hidden;
}

.nav-row {
  display: flex; align-items: center;
  padding: 0 18px;
}

/* ── 主导航行 ── */
.nav-main { height: 50px; }
.main-tabs { display: flex; align-items: center; height: 100%; }
.main-tabs button {
  display: flex; align-items: center; gap: 7px;
  height: 100%; padding: 0 6px; margin-right: 20px;
  border: none; background: transparent; cursor: pointer; outline: none;
  position: relative; font-size: 17px; font-weight: 700; color: #aaa;
  transition: color .25s ease;
  -webkit-tap-highlight-color: transparent;
}
.main-tabs button:last-child { margin-right: 0; }
.main-tabs button:hover { color: #c5c5c5; }
.main-tabs button.active { color: #E87FA8; }

.tab-svg {
  width: 20px; height: 20px;
  fill: none; stroke: #bbb; stroke-width: 2;
  stroke-linecap: round; stroke-linejoin: round;
  transition: all .25s ease;
}
.main-tabs button:hover .tab-svg { stroke: #ccc; }
.main-tabs button.active .tab-svg {
  stroke: #E87FA8; fill: rgba(255,198,217,0.16);
}
.main-tabs button::after {
  content: ''; position: absolute; bottom: 0; left: 0; right: 0;
  height: 3px; border-radius: 2px;
  background: linear-gradient(90deg, #FFC6D9, #E87FA8);
  transform: scaleX(0); transition: transform .3s cubic-bezier(.4,0,.2,1);
  transform-origin: left;
}
.main-tabs button.active::after { transform: scaleX(1); }

.publish-cta {
  margin-left: auto; display: flex; align-items: center; gap: 5px;
  height: 36px; padding: 0 18px; border-radius: 12px;
  background: linear-gradient(135deg, #FF88B2, #FFA8CC); color: #fff;
  font-size: 14px; font-weight: 600; text-decoration: none;
  box-shadow:
    inset 0 1px 0 rgba(255,255,255,0.30),
    0 2px 8px rgba(255,136,178,0.26);
  transition: all .22s ease;
}
.publish-cta:hover { transform: translateY(-1px); box-shadow: inset 0 1px 0 rgba(255,255,255,0.36), 0 4px 14px rgba(255,136,178,0.38); }
.publish-cta:active { transform: translateY(0) scale(0.98); }
.cta-svg { width: 15px; height: 15px; fill: none; stroke: #fff; stroke-width: 2.2; stroke-linecap: round; stroke-linejoin: round; }

/* ── 内容类型行 ── */
.nav-types {
  height: 40px; padding-top: 2px;
  border-top: 1px solid rgba(0,0,0,0.035);
  gap: 2px;
}
.nav-types button {
  height: 30px; padding: 0 18px; border: none; border-radius: 9px;
  background: transparent; font-size: 14px; font-weight: 500; cursor: pointer;
  color: #aaa; transition: all .2s ease;
}
.nav-types button:hover { color: #bbb; background: rgba(255,198,217,0.06); }
.nav-types button.active {
  color: #E87FA8; font-weight: 600;
  background: rgba(255,198,217,0.14);
  box-shadow: inset 0 0 0 1px rgba(255,198,217,0.08);
}

/* ── 兴趣分类行 ── */
/* ── 分类展开按钮 ── */
.cats-toggle {
  display: flex; align-items: center; gap: 3px;
  height: 30px; padding: 0 10px; border: none; border-radius: 9px;
  background: transparent; font-size: 13px; font-weight: 500; cursor: pointer;
  color: #bbb; transition: all .2s ease;
  margin-left: auto;
}
.cats-toggle:hover { color: #aaa; background: rgba(255,198,217,0.06); }
.cats-toggle.open { color: #E87FA8; }
.toggle-arrow {
  width: 14px; height: 14px;
  fill: none; stroke: currentColor; stroke-width: 2.2;
  stroke-linecap: round; stroke-linejoin: round;
  transition: transform .25s ease;
}
.cats-toggle.open .toggle-arrow { transform: rotate(180deg); }

/* ── 兴趣分类行 ── */
.nav-cats {
  padding: 6px 18px 8px;
  border-top: 1px solid rgba(0,0,0,0.025);
  gap: 4px; flex-wrap: wrap;
}
.nav-cats button {
  height: 28px; padding: 0 13px; border: none; border-radius: 8px;
  background: transparent; font-size: 13px; cursor: pointer;
  color: #bbb; transition: all .18s ease;
}
.nav-cats button:hover { color: #aaa; background: rgba(255,198,217,0.05); }
.nav-cats button.active {
  color: #E87FA8; font-weight: 500;
  background: rgba(255,198,217,0.10);
  box-shadow: inset 0 0 0 1px rgba(255,198,217,0.06);
}

/* 分类行过渡 */
.slide-enter-active { transition: all .3s cubic-bezier(.4,0,.2,1); }
.slide-leave-active { transition: all .2s cubic-bezier(.4,0,1,1); }
.slide-enter-from, .slide-leave-to { opacity: 0; transform: translateY(-4px); }

/* ═══════════ 内容区 ═══════════ */
.loading, .empty { text-align: center; padding: 60px 20px; color: #999; font-size: 14px; }
.empty a { color: #E87FA8; }
.load-more { text-align: center; padding: 16px; color: #E87FA8; cursor: pointer; font-size: 13px; }
</style>
