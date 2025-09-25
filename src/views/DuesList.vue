<template>
  <div class="dues-list-page">
    <h1>Iuran Anggota MT25</h1>
    
    <div class="filters">
      <div class="filter-box">
        <select v-model="periodFilter">
          <option value="">Semua Periode</option>
          <option v-for="period in periods" :key="period" :value="period">{{ formatPeriod(period) }}</option>
        </select>
      </div>
      <button class="btn-add" @click="showAddDueForm = true">Tambah Iuran</button>
    </div>
    
    <div class="summary-cards">
      <div class="summary-card">
        <h3>Total Iuran</h3>
        <p class="amount">Rp {{ formatCurrency(totalAmount) }}</p>
      </div>
      <div class="summary-card">
        <h3>Jumlah Pembayaran</h3>
        <p class="amount">{{ dues.length }}</p>
      </div>
      <div class="summary-card">
        <h3>Periode Aktif</h3>
        <p class="amount">{{ currentPeriod }}</p>
      </div>
    </div>
    
    <div class="dues-table-container">
      <table class="dues-table">
        <thead>
          <tr>
            <th>Anggota</th>
            <th>Jumlah</th>
            <th>Tanggal</th>
            <th>Periode</th>
            <th>Jenis</th>
            <th>Metode</th>
            <th>Catatan</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="due in filteredDues" :key="due.id">
            <td>{{ getMemberName(due.memberId) }}</td>
            <td>Rp {{ formatCurrency(due.amount) }}</td>
            <td>{{ formatDate(due.paymentDate) }}</td>
            <td>{{ formatPeriod(due.period) }}</td>
            <td>{{ due.dueType }}</td>
            <td>{{ due.paymentMethod }}</td>
            <td>{{ due.notes || '-' }}</td>
          </tr>
        </tbody>
      </table>
    </div>
    
    <!-- Modal untuk tambah iuran (implementasi sederhana) -->
    <div class="modal" v-if="showAddDueForm">
      <div class="modal-content">
        <h2>Tambah Iuran Baru</h2>
        <form @submit.prevent="saveDue">
          <div class="form-group">
            <label>Anggota</label>
            <select v-model="dueForm.memberId" required>
              <option value="">Pilih Anggota</option>
              <option v-for="member in members" :key="member.id" :value="member.id">
                {{ member.name }} ({{ member.chapter }})
              </option>
            </select>
          </div>
          <div class="form-group">
            <label>Jumlah (Rp)</label>
            <input type="number" v-model="dueForm.amount" min="0" required />
          </div>
          <div class="form-group">
            <label>Tanggal Pembayaran</label>
            <input type="date" v-model="dueForm.paymentDate" required />
          </div>
          <div class="form-group">
            <label>Jenis Iuran</label>
            <select v-model="dueForm.dueType" required>
              <option value="Monthly">Bulanan</option>
              <option value="Annual">Tahunan</option>
              <option value="Special">Khusus</option>
            </select>
          </div>
          <div class="form-group">
            <label>Periode</label>
            <input type="text" v-model="dueForm.period" required placeholder="YYYY-MM untuk bulanan, YYYY untuk tahunan" />
          </div>
          <div class="form-group">
            <label>Metode Pembayaran</label>
            <select v-model="dueForm.paymentMethod" required>
              <option value="Cash">Tunai</option>
              <option value="Transfer">Transfer Bank</option>
              <option value="E-wallet">E-wallet</option>
            </select>
          </div>
          <div class="form-group">
            <label>Catatan</label>
            <textarea v-model="dueForm.notes"></textarea>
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
  name: 'DuesList',
  setup() {
    const store = useStore()
    const periodFilter = ref('')
    const showAddDueForm = ref(false)
    
    const dueForm = ref({
      memberId: '',
      amount: 50000, // Default amount
      paymentDate: new Date().toISOString().split('T')[0],
      dueType: 'Monthly',
      period: getCurrentPeriod(),
      paymentMethod: 'Transfer',
      notes: ''
    })
    
    onMounted(async () => {
      await store.dispatch('fetchDues')
      await store.dispatch('fetchMembers')
    })
    
    const dues = computed(() => store.state.dues)
    const members = computed(() => store.state.members)
    
    const periods = computed(() => {
      const uniquePeriods = new Set()
      dues.value.forEach(due => {
        if (due.period) {
          uniquePeriods.add(due.period)
        }
      })
      return Array.from(uniquePeriods).sort().reverse()
    })
    
    const filteredDues = computed(() => {
      return dues.value.filter(due => {
        // Filter berdasarkan periode
        return !periodFilter.value || due.period === periodFilter.value
      }).sort((a, b) => new Date(b.paymentDate) - new Date(a.paymentDate))
    })
    
    const totalAmount = computed(() => {
      return filteredDues.value.reduce((total, due) => total + due.amount, 0)
    })
    
    const currentPeriod = computed(() => {
      return formatPeriod(getCurrentPeriod())
    })
    
    function getCurrentPeriod() {
      const now = new Date()
      return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
    }
    
    function getMemberName(memberId) {
      const member = members.value.find(m => m.id === memberId)
      return member ? member.name : 'Unknown Member'
    }
    
    function formatDate(dateString) {
      const date = new Date(dateString)
      return date.toLocaleDateString('id-ID', {
        day: '2-digit',
        month: 'short',
        year: 'numeric'
      })
    }
    
    function formatPeriod(period) {
      if (!period) return ''
      
      // Format untuk periode bulanan (YYYY-MM)
      if (period.includes('-')) {
        const [year, month] = period.split('-')
        const monthNames = [
          'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
          'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
        ]
        return `${monthNames[parseInt(month) - 1]} ${year}`
      }
      
      // Format untuk periode tahunan (YYYY)
      return `Tahun ${period}`
    }
    
    function formatCurrency(value) {
      return new Intl.NumberFormat('id-ID').format(value)
    }
    
    const saveDue = async () => {
      try {
        // Tambah iuran baru
        await store.dispatch('createDue', dueForm.value)
        
        // Refresh data
        await store.dispatch('fetchDues')
        
        // Reset form
        cancelForm()
      } catch (error) {
        alert(`Error: ${error.message}`)
      }
    }
    
    const cancelForm = () => {
      showAddDueForm.value = false
      dueForm.value = {
        memberId: '',
        amount: 50000,
        paymentDate: new Date().toISOString().split('T')[0],
        dueType: 'Monthly',
        period: getCurrentPeriod(),
        paymentMethod: 'Transfer',
        notes: ''
      }
    }
    
    return {
      periodFilter,
      periods,
      dues,
      filteredDues,
      members,
      totalAmount,
      currentPeriod,
      showAddDueForm,
      dueForm,
      getMemberName,
      formatDate,
      formatPeriod,
      formatCurrency,
      saveDue,
      cancelForm
    }
  }
}
</script>

<style scoped>
.dues-list-page {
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

.summary-cards {
  display: flex;
  gap: 1rem;
  margin-bottom: 1.5rem;
}

.summary-card {
  background-color: white;
  border-radius: 8px;
  padding: 1.5rem;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
  flex: 1;
}

.summary-card h3 {
  margin-bottom: 0.5rem;
  color: #666;
}

.summary-card .amount {
  font-size: 1.5rem;
  font-weight: bold;
}

.dues-table-container {
  overflow-x: auto;
}

.dues-table {
  width: 100%;
  border-collapse: collapse;
  background-color: white;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
  border-radius: 8px;
  overflow: hidden;
}

.dues-table th,
.dues-table td {
  padding: 0.75rem 1rem;
  text-align: left;
  border-bottom: 1px solid #eee;
}

.dues-table th {
  background-color: #f5f5f5;
  font-weight: bold;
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