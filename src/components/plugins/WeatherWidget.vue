<template>
  <div class="card">
    <!-- 右上角设置 -->
    <button class="settings-btn" @click.stop="showMenu = !showMenu" title="设置">⚙</button>
    <div class="settings-menu" v-if="showMenu" @click.stop>
      <div @click="refresh">🔄 刷新天气</div>
      <div @click="autoLocate">📍 自动定位</div>
    </div>

    <!-- 城市名 -->
    <div class="card-title" @click.stop="editing = true">
      <span v-if="!editing">
        🌤️ {{ city || '点击设置地区' }}
        <small class="edit-icon">✎</small>
      </span>
      <div v-else class="city-edit" @click.stop>
        <input
          ref="cityInputRef"
          v-model="cityInput"
          placeholder="输入城市名"
          @keyup.enter="setCity"
          @blur="setCity"
        />
      </div>
    </div>

    <!-- 天气 -->
    <div class="weather-main" @click="refresh">
      <span class="weather-icon">{{ icon }}</span>
      <span class="weather-temp">{{ temp }}°C</span>
    </div>
    <div class="weather-info">{{ desc }} · 湿度{{ humidity }}%</div>
    <div class="loc-status" v-if="locStatus" :class="{ ok: locStatus === '位于', fail: locStatus !== 'locating' && locStatus !== 'located' }">
      {{ locStatus === 'locating' ? '定位中...' : locStatus === 'located' ? '✅ 已定位' : locStatus }}
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import api from '../../utils/api'

const city = ref('')
const cityInput = ref('')
const editing = ref(false)
const showMenu = ref(false)
const temp = ref('--')
const icon = ref('🌤️')
const desc = ref('--')
const humidity = ref('--')

const CACHE_KEY = 'weather_cache'
const CACHE_TTL = 30 * 60 * 1000

const weatherCodes = {
  0: ['☀️', '晴'], 1: ['🌤️', '少云'], 2: ['⛅', '多云'], 3: ['☁️', '阴'],
  45: ['🌫️', '雾'], 51: ['🌦️', '小雨'], 61: ['🌧️', '中雨'], 80: ['🌧️', '阵雨'],
  95: ['⛈️', '雷雨'], 71: ['❄️', '小雪'], 85: ['❄️', '大雪']
}

function getWeatherDesc(code) {
  return weatherCodes[code] || ['🌤️', '未知']
}

const locStatus = ref('') // '', 'locating', 'located'

async function getLocation() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error('浏览器不支持定位'))
    navigator.geolocation.getCurrentPosition(
      resolve,
      (err) => {
        const msgs = { 1: '请允许定位权限', 2: '定位超时', 3: '定位超时' }
        reject(new Error(msgs[err.code] || '定位失败'))
      },
      { timeout: 5000, maximumAge: 300000 }
    )
  })
}

// 通过IP获取城市名（中文）
async function fetchCityByIP() {
  try {
    // 获取自己的公网IP
    const ipResp = await fetch('https://api.ipify.org?format=json')
    const { ip } = await ipResp.json()
    // 传给后端用 ip-api.com?lang=zh-CN 查询中文名
    const res = await api.get('/weather/iploc', { params: { ip } })
    const d = res.display || res.city
    if (d) { city.value = d; cityInput.value = d }
  } catch {}
}

async function fetchWeatherByCoords(lat, lon) {
  const res = await api.get('/weather', { params: { lat: lat.toFixed(2), lon: lon.toFixed(2) } })
  const cur = res.current
  temp.value = Math.round(cur.temperature_2m)
  humidity.value = cur.relative_humidity_2m
  const [ic, ds] = getWeatherDesc(cur.weather_code)
  icon.value = ic; desc.value = ds
  // 如果还没城市名，用IP定位补上
  if (!city.value) await fetchCityByIP()
}

async function fetchWeather() {
  // 先确保有地区名
  await fetchCityByIP()

  try {
    const cached = localStorage.getItem(CACHE_KEY)
    if (cached) {
      const { city: c, temp: t, icon: ic, desc: d, humidity: h, ts } = JSON.parse(cached)
      if (Date.now() - ts < CACHE_TTL) {
        if (c && !city.value) city.value = c
        temp.value = t; icon.value = ic; desc.value = d; humidity.value = h
        return
      }
    }
  } catch {}
  try {
    const pos = await getLocation()
    await fetchWeatherByCoords(pos.coords.latitude, pos.coords.longitude)
    saveCache()
  } catch {
    temp.value = '--'
  }
  // 无论如何确保有城市名
  if (!city.value) await fetchCityByIP()
  if (!city.value) city.value = ''
}

function saveCache() {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify({
      city: city.value, temp: temp.value, icon: icon.value,
      desc: desc.value, humidity: humidity.value, ts: Date.now()
    }))
  } catch {}
}

function setCity() {
  editing.value = false
  const c = cityInput.value.trim()
  if (c) { city.value = c; cityInput.value = c }
  else { cityInput.value = city.value }
  saveCache()
}

async function autoLocate() {
  showMenu.value = false
  locStatus.value = 'locating'
  try {
    const pos = await getLocation()
    await fetchWeatherByCoords(pos.coords.latitude, pos.coords.longitude)
    saveCache()
    locStatus.value = 'located'
    setTimeout(() => { locStatus.value = '' }, 2000)
  } catch (e) {
    locStatus.value = e.message || '定位失败'
    setTimeout(() => { locStatus.value = '' }, 3000)
  }
}

async function refresh() {
  showMenu.value = false
  locStatus.value = 'locating'
  try {
    await fetchWeather()
    locStatus.value = 'located'
    setTimeout(() => { locStatus.value = '' }, 2000)
  } catch {
    locStatus.value = '刷新失败'
    setTimeout(() => { locStatus.value = '' }, 3000)
  }
}

onMounted(fetchWeather)
</script>

<style scoped>
.card {
  background: linear-gradient(135deg, #6bc5ff, #007aff);
  border-radius: 14px; padding: 16px; color: #fff;
  box-shadow: var(--shadow); position: relative;
}

/* 设置按钮 */
.settings-btn {
  position: absolute; top: 10px; right: 10px;
  border: none; background: rgba(255,255,255,0.15); color: #fff;
  width: 26px; height: 26px; border-radius: 50%; font-size: 13px;
  cursor: pointer; display: flex; align-items: center; justify-content: center;
  z-index: 2;
}
.settings-btn:hover { background: rgba(255,255,255,0.3); }
.settings-menu {
  position: absolute; top: 38px; right: 8px; z-index: 3;
  background: #fff; border-radius: 10px; box-shadow: 0 4px 16px rgba(0,0,0,0.15);
  padding: 4px; min-width: 120px;
}
.settings-menu div {
  padding: 6px 12px; border-radius: 6px; cursor: pointer;
  font-size: 12px; color: #333; white-space: nowrap;
}
.settings-menu div:hover { background: #f5f5f7; }

.card-title { font-size: 14px; font-weight: 500; margin-bottom: 8px; min-height: 20px; padding-right: 28px; }
.card-title .edit-icon { font-size: 10px; opacity: 0.4; margin-left: 4px; }
.city-edit input {
  width: 100%; padding: 4px 10px; border: none; border-radius: 8px;
  font-size: 13px; outline: none; background: rgba(255,255,255,0.2); color: #fff;
}
.city-edit input::placeholder { color: rgba(255,255,255,0.5); }
.weather-main { display: flex; align-items: center; gap: 12px; }
.weather-icon { font-size: 40px; }
.weather-temp { font-size: 32px; font-weight: 300; }
.weather-info { font-size: 12px; margin-top: 6px; opacity: 0.85; }
.loc-status { font-size: 10px; margin-top: 4px; opacity: 0.7; }
.loc-status.ok { color: #a0ffa0; }
.loc-status.fail { color: #ffd0d0; }
</style>
