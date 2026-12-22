/*
 * Tujuan link / QR kafe: https://<app>/k/<kode>  (web owner: Pengaturan → App pelanggan).
 * Kode dicek server (app_cafe_resolve, SQL usulan 23), lalu aplikasi pindah ke kafe itu.
 */
import { useEffect, useRef, useState } from 'react'
import { router, useLocalSearchParams } from 'expo-router'
import { StyleSheet, View } from 'react-native'
import { Store } from 'lucide-react-native'
import { useAuth } from '../../auth/useAuth.js'
import { useBrand } from '../../brand/useBrand.js'
import { useCart } from '../../cart/useCart.js'
import { Button, EmptyState, LoadingState, Screen, useToast } from '../../components/ui.jsx'
import { isMissingRpc } from '../../lib/customer.js'

export default function CafeLinkScreen() {
  const { code } = useLocalSearchParams()
  const { supabase } = useAuth()
  const { cafe, loading: brandLoading, openCafe } = useBrand()
  const { keepOnlyCafe, restored } = useCart()
  const { toast } = useToast()
  const [problem, setProblem] = useState(null)
  const handled = useRef(null)

  useEffect(() => {
    if (!supabase || brandLoading || !restored || handled.current === code) return
    handled.current = code

    async function open() {
      const { data, error } = await supabase.rpc('app_cafe_resolve', { p_code: String(code || '') })
      if (error) {
        return setProblem(isMissingRpc(error) ? { title: 'Link kafe belum aktif', description: 'Silakan pindai QR di meja atau pesan lewat kasir.' } : { title: 'Link tidak dapat diperiksa', description: error.message })
      }
      if (data?.status === 'unavailable') return setProblem({ title: 'Kafe ini belum tersedia di aplikasi', description: `Silakan pesan langsung di kasir ${data.cafe?.name || 'kafe'}.` })
      if (data?.status !== 'ok') return setProblem({ title: 'Kafe tidak ditemukan', description: 'Link ini salah atau sudah diganti. Minta link terbaru ke kafenya.' })

      if (data.cafe.id !== cafe?.id) {
        if (!(await openCafe(data.cafe.id))) return setProblem({ title: 'Data kafe gagal dimuat', description: 'Periksa koneksi lalu buka lagi link-nya.' })
        if (keepOnlyCafe(data.cafe.id)) toast({ tone: 'info', title: 'Keranjang dikosongkan', description: 'Isinya dari kafe lain.' })
      }
      router.replace('/menu')
      return undefined
    }
    open()
  }, [brandLoading, cafe?.id, code, keepOnlyCafe, openCafe, restored, supabase, toast])

  if (!problem) return <Screen><LoadingState label="Membuka kafe..." /></Screen>
  return (
    <Screen>
      <View style={styles.center}>
        <EmptyState icon={Store} title={problem.title} description={problem.description}
          action={<Button title="Lihat menu" variant="secondary" onPress={() => router.replace('/menu')} />} />
      </View>
    </Screen>
  )
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', minHeight: 420 },
})
