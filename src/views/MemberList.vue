<template>
  <div class="member-list-page">
    <h1>Daftar Anggota MT25</h1>
    
    <div class="filters">
      <div class="search-box">
        <input type="text" v-model="searchQuery" placeholder="Cari anggota..." />
      </div>
      <div class="filter-box">
        <select v-model="chapterFilter">
          <option value="">Semua Chapter</option>
          <option v-for="chapter in chapters" :key="chapter" :value="chapter">{{ chapter }}</option>
        </select>
      </div>
      <button class="btn-add" @click="showAddMemberForm = true">Tambah Anggota</button>
    </div>
    
    <div class="members-table-container">
      <table class="members-table">
        <thead>
          <tr>
            <th>Nama</th>
            <th>Chapter</th>
            <th>Motor</th>
            <th>Kontak</th>
            <th>Status</th>
            <th>Aksi</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="member in filteredMembers" :key="member.id">
            <td>{{ member.name }}</td>
            <td>{{ member.chapter }}</td>
            <td>{{ member.bikeModel }} ({{ member.bikeYear }})</td>
            <td>{{ member.phone }}</td>
            <td>
              <span class="status" :class="{ active: member.active }">
                {{ member.active ? 'Aktif' : 'Tidak Aktif' }}
              </span>
            </td>
            <td class="actions">
              <button class="btn-view" @click="viewMemberDetails(member)">Detail</button>
              <button class="btn-edit" @click="editMember(member)">Edit</button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    
    <!-- Modal untuk tambah/edit anggota (implementasi sederhana) -->
    <div class="modal" v-if="showAddMemberForm || editingMember">
      <div class="modal-content">
        <h2>{{ editingMember ? 'Edit Anggota' : 'Tambah Anggota Baru' }}</h2>
        <form @submit.prevent="saveMember">
          <div class="form-group">
            <label>Nama</label>
            <input type="text" v-model="memberForm.name" required />
          </div>
          <div class="form-group">
            <label>Email</label>
            <input type="email" v-model="memberForm.email" required />
          </div>
          <div class="form-group">
            <label>Telepon</label>
            <input type="text" v-model="memberForm.phone" required />
          </div>
          <div class="form-group">
            <label>Chapter</label>
            <input type="text" v-model="memberForm.chapter" required />
          </div>
          <div class="form-group">
            <label>Model Motor</label>
            <input type="text" v-model="memberForm.bikeModel" required />
          </div>
          <div class="form-group">
            <label>Tahun Motor</label>
            <input type="number" v-model="memberForm.bikeYear" required />
          </div>
          <div class="form-group">
            <label>Alamat</label>
            <textarea v-model="memberForm.location.address" required></textarea>
          </div>
          <div class="form-actions">
            <button type="button" class="btn-cancel" @click="cancelForm">Batal</button>
            <button type="submit" class="btn-save">Simpan</button>
          </div>
        </form>
      </div>
    </div>
  </div>
</template>

<script>
import { ref, computed, onMounted } from 'vue'
import { useStore } from 'vuex'

export default {
  name: 'MemberList',
  setup() {
    const store = useStore()
    const searchQuery = ref('')
    const chapterFilter = ref('')
    const showAddMemberForm = ref(false)
    const editingMember = ref(null)
    
    const memberForm = ref({
      name: '',
      email: '',
      phone: '',
      chapter: '',
      bikeModel: '',
      bikeYear: new Date().getFullYear(),
      active: true,
      location: {
        type: 'Point',
        coordinates: [0, 0], // [longitude, latitude]
        address: ''
      }
    })
    
    onMounted(async () => {
      await store.dispatch('fetchMembers')
    })
    
    const members = computed(() => store.state.members)
    
    const chapters = computed(() => {
      const uniqueChapters = new Set()
      members.value.forEach(member => {
        if (member.chapter) {
          uniqueChapters.add(member.chapter)
        }
      })
      return Array.from(uniqueChapters).sort()
    })
    
    const filteredMembers = computed(() => {
      return members.value.filter(member => {
        // Filter berdasarkan pencarian
        const matchesSearch = member.name.toLowerCase().includes(searchQuery.value.toLowerCase()) ||
                             member.chapter.toLowerCase().includes(searchQuery.value.toLowerCase()) ||
                             member.bikeModel.toLowerCase().includes(searchQuery.value.toLowerCase())
        
        // Filter berdasarkan chapter
        const matchesChapter = !chapterFilter.value || member.chapter === chapterFilter.value
        
        return matchesSearch && matchesChapter
      })
    })
    
    const viewMemberDetails = (member) => {
      // Implementasi detail anggota (bisa menggunakan modal atau navigasi ke halaman detail)
      alert(`Detail anggota: ${member.name}`)
    }
    
    const editMember = (member) => {
      editingMember.value = member
      memberForm.value = { ...member }
    }
    
    const saveMember = async () => {
      try {
        if (editingMember.value) {
          // Update anggota yang ada
          await store.dispatch('updateMember', {
            id: editingMember.value.id,
            member: memberForm.value
          })
        } else {
          // Tambah anggota baru
          await store.dispatch('createMember', memberForm.value)
        }
        
        // Refresh data
        await store.dispatch('fetchMembers')
        
        // Reset form
        cancelForm()
      } catch (error) {
        alert(`Error: ${error.message}`)
      }
    }
    
    const cancelForm = () => {
      showAddMemberForm.value = false
      editingMember.value = null
      memberForm.value = {
        name: '',
        email: '',
        phone: '',
        chapter: '',
        bikeModel: '',
        bikeYear: new Date().getFullYear(),
        active: true,
        location: {
          type: 'Point',
          coordinates: [0, 0],
          address: ''
        }
      }
    }
    
    return {
      searchQuery,
      chapterFilter,
      chapters,
      filteredMembers,
      showAddMemberForm,
      editingMember,
      memberForm,
      viewMemberDetails,
      editMember,
      saveMember,
      cancelForm
    }
  }
}
</script>

<style scoped>
.member-list-page {
  padding: 1rem;
}

h1 {
  margin-bottom: 1.5rem;
}

.filters {
  display: flex;
  gap: 1rem;
  margin-bottom: 1.5rem;
}

.search-box input,
.filter-box select {
  padding: 0.5rem;
  border: 1px solid #ddd;
  border-radius: 4px;
  min-width: 200px;
}

.btn-add {
  background-color: #4CAF50;
  color: white;
  border: none;
  padding: 0.5rem 1rem;
  border-radius: 4px;
  cursor: pointer;
  margin-left: auto;
}

.members-table-container {
  overflow-x: auto;
}

.members-table {
  width: 100%;
  border-collapse: collapse;
  background-color: white;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
  border-radius: 8px;
  overflow: hidden;
}

.members-table th,
.members-table td {
  padding: 0.75rem 1rem;
  text-align: left;
  border-bottom: 1px solid #eee;
}

.members-table th {
  background-color: #f5f5f5;
  font-weight: bold;
}

.status {
  display: inline-block;
  padding: 0.25rem 0.5rem;
  border-radius: 4px;
  background-color: #f44336;
  color: white;
}

.status.active {
  background-color: #4CAF50;
}

.actions {
  display: flex;
  gap: 0.5rem;
}

.btn-view,
.btn-edit {
  padding: 0.25rem 0.5rem;
  border: none;
  border-radius: 4px;
  cursor: pointer;
}

.btn-view {
  background-color: #2196F3;
  color: white;
}

.btn-edit {
  background-color: #FF9800;
  color: white;
}

/* Modal styles */
.modal {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background-color: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
}

.modal-content {
  background-color: white;
  padding: 2rem;
  border-radius: 8px;
  width: 500px;
  max-width: 90%;
  max-height: 90vh;
  overflow-y: auto;
}

.form-group {
  margin-bottom: 1rem;
}

.form-group label {
  display: block;
  margin-bottom: 0.5rem;
  font-weight: bold;
}

.form-group input,
.form-group textarea,
.form-group select {
  width: 100%;
  padding: 0.5rem;
  border: 1px solid #ddd;
  border-radius: 4px;
}

.form-group textarea {
  min-height: 100px;
}

.form-actions {
  display: flex;
  justify-content: flex-end;
  gap: 1rem;
  margin-top: 1.5rem;
}

.btn-cancel {
  background-color: #f5f5f5;
  border: 1px solid #ddd;
  padding: 0.5rem 1rem;
  border-radius: 4px;
  cursor: pointer;
}

.btn-save {
  background-color: #4CAF50;
  color: white;
  border: none;
  padding: 0.5rem 1rem;
  border-radius: 4px;
  cursor: pointer;
}
</style>