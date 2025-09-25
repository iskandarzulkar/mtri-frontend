<template>
  <div class="member-map-wrapper">
    <h1>Peta Anggota MTRI Indonesia</h1>
    
    <div class="main-content">
      
      <div class="search-panel">
        <div class="search-controls card">
          <h3>Cari Anggota Terdekat</h3>
          <div class="form-group">
            <label>Jarak (km)</label>
            <input type="number" v-model="searchDistance" min="1" max="100" />
          </div>
          <button @click="findNearbyMembers" class="btn-primary">Cari Anggota Terdekat</button>
        </div>
        
        <div class="nearby-members-list card" v-if="nearbyMembers?.length">
          <h3>Anggota Terdekat ({{ nearbyMembers.length }})</h3>
          <ul class="member-list">
            <li v-for="member in nearbyMembers" :key="member.id" class="member-item" @click="centerMapOnMember(member)">
              <div class="member-info">
                <strong>{{ member.name }}</strong>
                <p>{{ member.chapter }} - {{ calculateDistance(member) }} km</p>
              </div>
            </li>
          </ul>
        </div>
        
        <div v-else-if="searchPerformed" class="no-results card">
          <p>Tidak ada anggota dalam jarak {{ searchDistance }} km</p>
        </div>
      </div>
      
      <div id="member-location-map" ref="mapContainer"></div>
      
    </div>
  </div>
</template>

<script>
import { ref, onMounted, computed, nextTick } from 'vue'
import { useStore } from 'vuex'
import { useRouter } from 'vue-router' // Diperlukan untuk navigasi pop-up
import L from 'leaflet'
import 'leaflet/dist/leaflet.css' // Pastikan CSS Leaflet diimpor

// Fixer untuk ikon default di webpack/vite
import iconRetinaUrl from 'leaflet/dist/images/marker-icon-2x.png'
import iconUrl from 'leaflet/dist/images/marker-icon.png'
import shadowUrl from 'leaflet/dist/images/marker-shadow.png'

// Konfigurasi ulang aset ikon Leaflet (Memperbaiki error syntax)
delete L.Icon.Default.prototype._getIconUrl; 
L.Icon.Default.mergeOptions({
  iconRetinaUrl: iconRetinaUrl,
  iconUrl: iconUrl,
  shadowUrl: shadowUrl,
});
// Akhir Fixer

export default {
  name: 'MemberMap',
  setup() {
    const store = useStore()
    const router = useRouter()
    const mapContainer = ref(null)
    const searchDistance = ref(10)
    const searchPerformed = ref(false)
    let map = null
    let userMarker = null
    let memberMarkers = []
    
    // States/Getters
    const userLocation = computed(() => store.state.userLocation)
    const nearbyMembers = computed(() => store.state.nearbyMembers)
    
    onMounted(async () => {
      // Tunggu DOM diperbarui setelah mount
      await nextTick(() => {
        initMap()
      })
    })

    const initMap = () => {
      if (!mapContainer.value) return

      // Hapus peta lama jika ada (untuk hot-reload)
      if (map) {
        map.remove();
      }

      // Koordinat tengah Indonesia
      const indonesiaCenter = [-2.5489, 118.0149]
      
      // Inisialisasi peta
      map = L.map('member-location-map', {
        center: indonesiaCenter,
        zoom: 5,
        minZoom: 4,
        maxZoom: 14,
        maxBounds: [
          [-15, 85], 
          [10, 145]
        ],
        maxBoundsViscosity: 1.0
      })

      // Tambahkan layer peta
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
        maxZoom: 19
      }).addTo(map)

      // **SOLUSI UTAMA** untuk peta kotak-kotak/tidak jelas
      // Beri sedikit penundaan jika mapContainer di-render secara dinamis
      setTimeout(() => {
        map.invalidateSize()
      }, 100)

      // Dapatkan lokasi pengguna
      map.locate({ setView: true, maxZoom: 13 })
      
      map.on('locationfound', (e) => {
        const { lat, lng } = e.latlng
        store.dispatch('setUserLocation', { latitude: lat, longitude: lng })
        
        // Hapus marker lama dan tambahkan marker lokasi pengguna
        if (userMarker) {
          userMarker.remove()
        }
        
        userMarker = L.marker([lat, lng], {
          icon: L.divIcon({
            className: 'user-location-marker-container',
            html: '<div class="pulse"></div>',
            iconSize: [20, 20]
          })
        }).addTo(map)

        userMarker.bindPopup('Lokasi Anda').openPopup()
        // userMarker.bindPopup('Lokasi Anda').openPopup()
        
        // Cari anggota terdekat secara otomatis
        findNearbyMembers()
      })
      
      map.on('locationerror', (e) => {
        console.error('Error mendapatkan lokasi:', e.message)
        alert('Tidak dapat mendapatkan lokasi Anda. Izinkan lokasi untuk mencari anggota terdekat.')
      })
    }
    
    const findNearbyMembers = async () => {
      if (!userLocation.value) {
        alert('Lokasi Anda belum tersedia. Mohon izinkan akses lokasi.')
        return
      }
      
      // Hapus marker anggota sebelumnya
      memberMarkers.forEach(marker => {
        marker.remove()
      })
      memberMarkers = []
      
      // Cari anggota terdekat melalui Vuex
      await store.dispatch('fetchNearbyMembers', {
        longitude: userLocation.value.longitude,
        latitude: userLocation.value.latitude,
        distance: searchDistance.value
      })
      
      searchPerformed.value = true
      
      // Tambahkan marker untuk anggota terdekat
      const allCoordinates = userMarker ? [userMarker.getLatLng()] : []

      nearbyMembers.value.forEach(member => {
        if (member.location && member.location.coordinates) {
          const [longitude, latitude] = member.location.coordinates
          const latLng = [latitude, longitude]

          const marker = L.marker(latLng).addTo(map)
          
          // Buat elemen popup secara dinamis untuk Vue Router
          const popupContent = document.createElement('div')
          popupContent.innerHTML = `
            <strong>${member.name}</strong><br>
            Chapter: ${member.chapter || 'N/A'}<br>
            Jarak: ${calculateDistance(member)} km<br>
            <button id="detail-btn-${member.id}" class="popup-btn-detail">Lihat Detail</button>
          `
          
          marker.bindPopup(popupContent).on('popupopen', () => {
            document.getElementById(`detail-btn-${member.id}`).addEventListener('click', () => {
              router.push(`/members/${member.id}`)
            })
          })
          
          memberMarkers.push(marker)
          allCoordinates.push(latLng)
        }
      })
      
      // Sesuaikan tampilan peta untuk menampilkan semua marker
      if (allCoordinates.length > 0 && map) {
        const bounds = L.latLngBounds(allCoordinates)
        map.fitBounds(bounds, { padding: [50, 50], maxZoom: 13 })
      } else if (userMarker) {
        // Jika tidak ada anggota terdekat, fokus ke lokasi pengguna
        map.setView(userMarker.getLatLng(), 13)
      }
    }
    
    const centerMapOnMember = (member) => {
      if (member.location && member.location.coordinates) {
        const [longitude, latitude] = member.location.coordinates
        const targetLat = latitude
        const targetLng = longitude

        map.setView([targetLat, targetLng], 15)
        
        // Cari dan buka popup marker anggota
        memberMarkers.forEach(marker => {
          const markerLatLng = marker.getLatLng()
          if (markerLatLng.lat.toFixed(5) === targetLat.toFixed(5) && markerLatLng.lng.toFixed(5) === targetLng.toFixed(5)) {
            marker.openPopup()
          }
        })
      }
    }
    
    // Fungsi Haversine untuk menghitung jarak
    const calculateDistance = (member) => {
      if (!userLocation.value || !member.location || !member.location.coordinates) {
        return 'N/A'
      }
      
      const [memberLng, memberLat] = member.location.coordinates
      const userLat = userLocation.value.latitude
      const userLng = userLocation.value.longitude
      
      const R = 6371 // Radius bumi dalam km
      const dLat = toRad(memberLat - userLat)
      const dLon = toRad(memberLng - userLng)
      
      const a = 
        Math.sin(dLat/2) * Math.sin(dLat/2) +
        Math.cos(toRad(userLat)) * Math.cos(toRad(memberLat)) * Math.sin(dLon/2) * Math.sin(dLon/2)
        
      const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a))
      const distance = R * c
      
      return distance.toFixed(1)
    }

    const toRad = (v) => (v * Math.PI) / 180
    
    return {
      mapContainer,
      searchDistance,
      nearbyMembers,
      searchPerformed,
      findNearbyMembers,
      centerMapOnMember,
      calculateDistance
    }
  }
}
</script>


<style scoped>
/* Kartu Dasar */
.card {
  background-color: white;
  border-radius: 8px;
  padding: 1rem;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
}

/* Kontainer Utama - Flexbox Vertikal */
.member-map-wrapper {
  display: flex;
  flex-direction: column;
  padding: 1rem;
  /* Atur tinggi agar mengambil sisa viewport, kurangi 1rem padding atas/bawah */
  height: calc(100vh - 2rem); 
  min-height: 500px; /* Batasan minimal agar tidak terlalu kecil di layar kecil */
}

h1 {
  margin-bottom: 1rem;
  color: #34495e;
}

/* Kontainer Utama Konten (Panel dan Peta) - Flexbox Horizontal */
.main-content {
  display: flex;
  flex: 1; /* Konten utama mengambil sisa ruang vertikal */
  gap: 1.5rem;
  min-height: 0; /* Penting untuk Flexbox agar konten tidak overflow */
}

/* Panel Pencarian (Kiri) - Flexbox Vertikal */
.search-panel {
  display: flex;
  flex-direction: column;
  width: 350px; /* Lebar tetap untuk panel samping */
  min-width: 300px;
  gap: 1.5rem;
}

/* Kontrol Pencarian dan Hasil */
.search-controls {
  /* Sudah memiliki .card styles */
}

.nearby-members-list {
  flex: 1; /* Mengambil sisa ruang vertikal di dalam .search-panel */
  overflow-y: auto; /* Agar daftar anggota bisa discroll */
}

.form-group {
  margin-bottom: 1rem;
}

.form-group label {
  display: block;
  margin-bottom: 0.5rem;
  font-weight: 600;
  color: #555;
}

.form-group input {
  width: 100%;
  padding: 0.6rem;
  border: 1px solid #ddd;
  border-radius: 4px;
}

.btn-primary {
  background-color: #4CAF50;
  color: white;
  border: none;
  padding: 0.75rem 1rem;
  border-radius: 4px;
  cursor: pointer;
  width: 100%;
  font-weight: bold;
  transition: background-color 0.3s;
}

.btn-primary:hover {
  background-color: #388e3c;
}

.no-results {
  /* Sudah memiliki .card styles */
  text-align: center;
  padding: 2rem;
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
}

.member-list {
  list-style: none;
  padding: 0;
  margin: 0;
}

.member-item {
  padding: 0.75rem 0;
  border-bottom: 1px solid #eee;
  cursor: pointer;
  transition: background-color 0.2s;
}

.member-item:last-child {
  border-bottom: none;
}

.member-item:hover {
  background-color: #f7f7f7;
}

.member-info p {
  margin: 0.25rem 0 0;
  font-size: 0.9em;
  color: #888;
}

/* Kontainer Peta - Mengambil sisa ruang horizontal */
#member-location-map {
  flex: 1; /* Mengambil semua sisa ruang horizontal */
  width: auto; 
  height: auto; 
  border-radius: 12px;
  overflow: hidden;
  border: 3px solid #4CAF50; /* Border meniru style MT25/Motor */
  box-shadow: 0 6px 15px rgba(0, 0, 0, 0.2);
  transition: all 0.3s ease-in-out;
}

.popup-btn-detail {
  margin-top: 5px; 
  padding: 5px 10px; 
  cursor: pointer; 
  border: none; 
  background-color: #3498db; 
  color: white; 
  border-radius: 4px;
}

/* Style untuk Pulse Marker Pengguna */
.user-location-marker-container {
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
  box-shadow: 0 0 0 rgba(0, 128, 255, 0.4);
  animation: pulse 2s infinite;
}

@keyframes pulse {
  0% {
    box-shadow: 0 0 0 0 rgba(0, 128, 255, 0.4);
  }
  70% {
    box-shadow: 0 0 0 15px rgba(0, 128, 255, 0); 
  }
  100% {
    box-shadow: 0 0 0 0 rgba(0, 128, 255, 0);
  }
}
</style>