<template>
  <div class="widgets">
    <div v-if="keys.includes('music')" class="w-card">
      <MusicWidget :userId="userId" />
    </div>
    <ClockWidget v-if="keys.includes('clock')" />
    <WeatherWidget v-if="keys.includes('weather')" />
  </div>
</template>

<script setup>
import ClockWidget from './plugins/ClockWidget.vue'
import WeatherWidget from './plugins/WeatherWidget.vue'
import MusicWidget from './plugins/MusicWidget.vue'

const props = defineProps({ keys: Array, userId: Number })
const emit = defineEmits(['manage'])
</script>

<style scoped>
.widgets { display: flex; flex-direction: column; gap: 10px; }
.w-card { border-radius: 14px; overflow: hidden; }
</style>
