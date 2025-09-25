<template>
  <div class="dashboard">
    <h1>Dashboard Komunitas MT25 Indonesia</h1>
    
    <div class="stats-container">
      <div class="stat-card">
        <h3>Total Anggota</h3>
        <p class="stat-value">{{ totalMembers }}</p>
      </div>
      <div class="stat-card">
        <h3>Total Iuran</h3>
        <p class="stat-value">Rp {{ formatCurrency(totalDues) }}</p>
      </div>
      <div class="stat-card">
        <h3>Jumlah Chapter</h3>
        <p class="stat-value">{{ Object.keys(membersByChapter).length }}</p>
      </div>
    </div>
    
    <div class="map-container">
      <h2>Peta Anggota MT25 Indonesia</h2>
      <div id="indonesia-map" ref="mapContainer"></div>
    </div>
  </div>
</template>

<script>
import { ref, onMounted, computed, nextTick } from 'vue'
import { useStore } from 'vuex'
import { useRouter } from 'vue-router' // Tambahkan ini jika menggunakan vue-router
import L from 'leaflet'
import 'leaflet/dist/leaflet.css' // Pastikan CSS Leaflet diimpor

// Fixer untuk ikon default di webpack/vite, jika ikon tidak muncul
import iconRetinaUrl from 'leaflet/dist/images/marker-icon-2x.png'
import iconUrl from 'leaflet/dist/images/marker-icon.png'
import shadowUrl from 'leaflet/dist/images/marker-shadow.png'

// Konfigurasi ulang aset ikon Leaflet
delete L.Icon.Default.prototype._getIconUrl; 
L.Icon.Default.mergeOptions({
  iconRetinaUrl: iconRetinaUrl,
  iconUrl: iconUrl,
  shadowUrl: shadowUrl,
});
// Akhir Fixer

export default {
  name: 'Dashboard',
  setup() {
    const store = useStore()
    const router = useRouter() // Inisialisasi router
    const mapContainer = ref(null)
    let map = null
    
    // States/Getters
    const totalMembers = computed(() => store.getters.totalMembers)
    const totalDues = computed(() => store.getters.totalDues)
    const membersByChapter = computed(() => store.getters.membersByChapter)
    const members = computed(() => store.state.members)

    const formatCurrency = (value) => {
      // Pastikan value adalah angka sebelum diformat
      const num = typeof value === 'string' ? parseFloat(value) : value
      if (isNaN(num)) return '0'
      return new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 }).format(num)
    }

    onMounted(async () => {
      // Tunggu hingga data dan DOM siap
      await store.dispatch('fetchMembers')
      await store.dispatch('fetchDues')
      
      // Menggunakan nextTick memastikan DOM telah diperbarui
      await nextTick(() => {
          initMap()
      })
    })

    const initMap = () => {
      if (!mapContainer.value) {
        console.error("Map container is not ready.")
        return
      }

      // Hapus peta lama jika ada (penting untuk hot-reload Vue)
      if (map) {
        map.remove();
      }
      
      // Koordinat tengah Indonesia
      const indonesiaCenter = [-2.5489, 118.0149]

      // Inisialisasi peta
      map = L.map(mapContainer.value, {
        center: indonesiaCenter,
        zoom: 5,
        minZoom: 4,
        maxZoom: 10,
        // Batasi peta ke sekitar area Asia Tenggara/Indonesia
        maxBounds: [
          [-15, 85], // Selatan/Barat Jauh
          [20, 145]  // Utara/Timur Jauh
        ],
        maxBoundsViscosity: 1.0 // Membuat batasan bersifat solid
      })

      // Tambahkan layer peta OpenStreetMap
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
        maxZoom: 19
      }).addTo(map)

      // =======================================================
      // SOLUSI UTAMA: Perbaiki tampilan kotak-kotak/patah-patah
      // =======================================================
      // Ini memaksa Leaflet menghitung ulang ukuran kontainer
      map.invalidateSize(); 

      // Tambahkan marker untuk setiap anggota
      const markersCoordinates = []
      members.value.forEach(member => {
        // Asumsi data member.location.coordinates adalah [longitude, latitude]
        if (member.location && member.location.coordinates && member.location.coordinates.length === 2) {
          const [longitude, latitude] = member.location.coordinates
          
          // Tukar menjadi [latitude, longitude] untuk Leaflet
          const latLng = [latitude, longitude] 
          
          const marker = L.marker(latLng).addTo(map)
          
          // Menggunakan fungsi wrapper untuk menavigasi dari Popup
          const popupContent = document.createElement('div')
          popupContent.innerHTML = `
            <strong>${member.name}</strong><br>
            Chapter: ${member.chapter || 'N/A'}<br>
            Motor: ${member.bikeModel || 'N/A'} (${member.bikeYear || 'N/A'})<br>
            <button id="detail-btn-${member.id}" style="margin-top: 5px; padding: 5px 10px; cursor: pointer; border: none; background-color: #007bff; color: white; border-radius: 4px;">Lihat Detail</button>
          `
          // Tambahkan event listener ke tombol di dalam popup
          marker.bindPopup(popupContent).on('popupopen', () => {
            document.getElementById(`detail-btn-${member.id}`).addEventListener('click', () => {
              router.push(`/members/${member.id}`) // Navigasi menggunakan router Vue
            })
          })
          
          markersCoordinates.push(latLng)
        }
      })

      // Auto zoom fit semua marker
      if (markersCoordinates.length > 0) {
        const bounds = L.latLngBounds(markersCoordinates)
        // Set zoom 1 tingkat lebih dekat jika area terlalu kecil
        map.fitBounds(bounds, { padding: [50, 50], maxZoom: 8 }) 
      }

      // Dapatkan lokasi pengguna
      map.locate({ setView: false, maxZoom: 16 })
      
      map.on('locationfound', (e) => {
        const { lat, lng } = e.latlng
        store.dispatch('setUserLocation', { latitude: lat, longitude: lng })
        
        // Tambahkan marker lokasi pengguna
        const userMarker = L.marker([lat, lng], {
          icon: L.divIcon({
            className: 'user-location-marker-container',
            html: '<div class="pulse"></div>',
            iconSize: [20, 20]
          })
        }).addTo(map)
        
        userMarker.bindPopup('Lokasi Anda').openPopup()
        
        // Cari anggota terdekat
        store.dispatch('fetchNearbyMembers', {
          latitude: lat,
          longitude: lng,
          distance: 10 // 10km
        })
      })
      
      map.on('locationerror', (e) => {
        console.warn('Error mendapatkan lokasi:', e.message)
      })
    }
    
    return {
      mapContainer,
      totalMembers,
      totalDues,
      membersByChapter,
      formatCurrency
    }
  }
}
</script>

<style scoped>
/* Pastikan Anda sudah mengimpor 'leaflet/dist/leaflet.css' di script */

.dashboard {
  padding: 1rem;
}

.stats-container {
  display: flex;
  gap: 1rem;
  margin-bottom: 2rem;
  flex-wrap: wrap; /* Pastikan responsif */
}

.stat-card {
  background-color: white;
  border-radius: 8px;
  padding: 1.5rem;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
  flex: 1 1 300px; /* Fleksibel untuk ukuran layar berbeda */
}

.stat-value {
  font-size: 2rem;
  font-weight: bold;
  margin-top: 0.5rem;
  color: #3498db; /* Warna yang lebih cerah */
}

.map-container {
  background-color: white;
  border-radius: 8px;
  padding: 1.5rem;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
  overflow: hidden; /* Penting untuk mencegah masalah layout */
}

#indonesia-map {
  height: 500px; /* PENTING: Tinggi harus didefinisikan! */
  width: 100%;
  margin-top: 1rem;
  /* Pastikan map tidak memiliki padding/margin internal yang aneh */
}

/* Style untuk Marker Lokasi Pengguna */
.user-location-marker-container {
  /* Class yang digunakan oleh L.divIcon */
  position: relative;
  width: 20px !important; 
  height: 20px !important;
}

.pulse {
  display: block;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: rgba(0, 128, 255, 0.7);
  border: 2px solid white;
  cursor: pointer;
  box-shadow: 0 0 0 rgba(0, 128, 255, 0.4);
  animation: pulse 2s infinite;
}

@keyframes pulse {
  0% {
    box-shadow: 0 0 0 0 rgba(0, 128, 255, 0.4);
  }
  70% {
    box-shadow: 0 0 0 15px rgba(0, 128, 255, 0); /* Skala pulse yang lebih besar */
  }
  100% {
    box-shadow: 0 0 0 0 rgba(0, 128, 255, 0);
  }
}
</style>