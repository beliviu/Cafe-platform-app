/*
 * Tujuan QR meja: https://<app>/meja/<token>  (atau mobilecustomer://meja/<token>).
 * Token dicek server (table_qr_resolve). QR milik kafe lain memindahkan aplikasi ke kafe itu.
 */
import { useEffect, useRef, useState } from 'react'
import { router, useLocalSearchParams } from 'expo-router'
import { StyleSheet, View } from 'react-native'
import { QrCode } from 'lucide-react-native'
import { useAuth } from '../../auth/useAuth.js'
import { useBrand } from '../../brand/useBrand.js'
import { useCart } from '../../cart/useCart.js'
import { Button, EmptyState, LoadingState, Screen, useToast } from '../../components/ui.jsx'
import { isMissingRpc } from '../../lib/customer.js'

export default function TableQrScreen() {
  const { token } = useLocalSearchParams()
  const { supabase } = useAuth()
  const { cafe, loading: brandLoading, openCafe } = useBrand()
  const { setTable, keepOnlyCafe, restored } = useCart()
  const { toast } = useToast()
  const [problem, setProblem] = useState(null)

  // Sekali per token: pindah kafe mengubah `cafe`, jadi efek ini tidak boleh mengulang dirinya.
  const handled = useRef(null)

  useEffect(() => {
    // Tunggu keranjang dipulihkan, supaya isi lama tidak menimpa meja & keranjang yang baru.
    if (!supabase || brandLoading || !restored || handled.current === token) return
    handled.current = token

    async function open() {
      const { data, error } = await supabase.rpc('table_qr_resolve', { p_token: String(token || '') })
      if (error) {
        return setProblem(isMissingRpc(error) ? { title: 'Pesan dari meja belum aktif', description: 'Kafe belum menyalakan fitur QR meja. Silakan pesan lewat kasir.' } : { title: 'QR tidak dapat diperiksa', description: error.message })
      }
      if (!data) return setProblem({ title: 'QR meja tidak dikenal', description: 'QR ini sudah tidak berlaku atau rusak. Minta QR baru ke kasir.' })

      if (data.cafe_id !== cafe?.id) {
        const check = await supabase.rpc('app_cafe_resolve', { p_cafe_id: data.cafe_id }) // belum ada sebelum SQL 23
        if (check.data?.status === 'unavailable') return setProblem({ title: 'Kafe ini belum tersedia di aplikasi', description: `Silakan pesan langsung di kasir ${data.cafe_name}.` })
        if (!(await openCafe(data.cafe_id))) return setProblem({ title: 'Data kafe gagal dimuat', description: 'Periksa koneksi lalu pindai ulang QR-nya.' })
        if (keepOnlyCafe(data.cafe_id)) toast({ tone: 'info', title: 'Keranjang dikosongkan', description: 'Isinya dari kafe lain.' })
      }

      if (!data.active) return setProblem({ title: `Meja ${data.label} sedang tidak dipakai`, description: 'Silakan pindah meja atau pesan di kasir.' })
      if (!data.qr_enabled) return setProblem({ title: 'Pesan dari meja sedang dimatikan', description: 'Silakan pesan langsung di kasir.' })
      setTable({ token: String(token), label: data.label, area: data.area, cafe_id: data.cafe_id, cafe_name: data.cafe_name })
      toast({ tone: 'success', title: `Meja ${data.label}`, description: 'Pesananmu akan diantar ke meja ini.' })
      router.replace('/menu')
      return undefined
    }
    open()
  }, [brandLoading, cafe?.id, keepOnlyCafe, openCafe, restored, setTable, supabase, toast, token])

  if (!problem) return <Screen><LoadingState label="Memeriksa QR meja..." /></Screen>
  return (
    <Screen>
      <View style={styles.center}>
        <EmptyState icon={QrCode} title={problem.title} description={problem.description}
          action={<Button title="Lihat menu" variant="secondary" onPress={() => router.replace('/menu')} />} />
      </View>
    </Screen>
  )
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', minHeight: 420 },
})
