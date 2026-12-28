'use client';

import React, { useEffect, useState } from 'react';
import PageContainer from '@/components/layout/page-container';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { fetchClient } from '@/lib/api/fetch-client';
import { toast } from 'sonner';
import {
  IconBuilding,
  IconCheck,
  IconGlobe,
  IconId,
  IconMail,
  IconPhone,
  IconRefresh,
  IconWorld,
} from '@tabler/icons-react';

interface CompanyRecord {
  name: string;
  company_name: string;
  tax_id: string;
  phone_no: string;
  email: string;
  website: string;
  country: string;
  default_currency: string;
}

export default function EmpresaConfigPage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [companyId, setCompanyId] = useState<string>('');
  const [form, setForm] = useState<CompanyRecord>({
    name: '',
    company_name: "Mani's Castle",
    tax_id: '',
    phone_no: '',
    email: '',
    website: '',
    country: 'Colombia',
    default_currency: 'COP',
  });

  const loadCompany = async () => {
    try {
      setLoading(true);
      setError(null);
      const fields = encodeURIComponent(
        JSON.stringify([
          'name',
          'company_name',
          'tax_id',
          'phone_no',
          'email',
          'website',
          'country',
          'default_currency',
        ]),
      );
      const res = await fetchClient<any>(
        `/api/resource/Company?limit_page_length=1&fields=${fields}`,
      );
      const list = Array.isArray(res?.data?.data)
        ? res.data.data
        : Array.isArray(res?.data)
          ? res.data
          : [];
      const comp = list[0];
      if (comp) {
        setCompanyId(comp.name);
        setForm({
          name: comp.name || '',
          company_name: comp.company_name || comp.name || "Mani's Castle",
          tax_id: comp.tax_id || '',
          phone_no: comp.phone_no || '',
          email: comp.email || '',
          website: comp.website || '',
          country: comp.country || 'Colombia',
          default_currency: comp.default_currency || 'COP',
        });
      }
    } catch (err: any) {
      setError(err?.message || 'No se pudieron cargar los datos de la empresa.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCompany();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!companyId) {
      toast.error('No se encontró el registro principal de la empresa.');
      return;
    }
    try {
      setSaving(true);
      setError(null);
      await fetchClient(`/api/resource/Company/${encodeURIComponent(companyId)}`, {
        method: 'PUT',
        body: JSON.stringify({
          tax_id: form.tax_id.trim(),
          phone_no: form.phone_no.trim(),
          email: form.email.trim(),
          website: form.website.trim(),
          country: form.country.trim() || 'Colombia',
        }),
      });
      toast.success(
        'Datos de la empresa guardados. Ya aparecen automáticamente en Excel, PDF y correos.',
      );
      await loadCompany();
    } catch (err: any) {
      const msg = err?.message || 'No se pudieron guardar los datos de la empresa.';
      setError(msg);
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  return (
    <PageContainer scrollable>
      <div className='w-full min-w-0 space-y-4'>
        {/* Cabecera ejecutiva */}
        <div className='flex flex-col justify-between gap-3 rounded-xl border border-emerald-950/10 bg-white px-4 py-3.5 shadow-xs dark:bg-card lg:flex-row lg:items-center'>
          <div className='flex min-w-0 items-center gap-2.5'>
            <span className='flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70'>
              <IconBuilding className='h-4 w-4' />
            </span>
            <div className='min-w-0'>
              <h1 className='text-base leading-tight font-bold tracking-tight text-foreground sm:text-lg lg:text-xl'>
                Datos Oficiales de la Empresa
              </h1>
              <p className='text-xs text-muted-foreground'>
                Configura el NIT, teléfono, correo y sitio web que salen automáticamente en Excel, PDF y correos.
              </p>
            </div>
          </div>

          <div className='flex w-full flex-wrap items-center gap-2 lg:w-auto'>
            <Button
              type='button'
              variant='outline'
              size='sm'
              onClick={loadCompany}
              disabled={loading}
              className='h-9 gap-1.5 bg-white text-xs'
            >
              <IconRefresh className='h-4 w-4' />
              Actualizar
            </Button>
          </div>
        </div>

        {error && (
          <Alert variant='destructive'>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        <div className='grid grid-cols-1 gap-4 lg:grid-cols-12'>
          {/* Formulario editable */}
          <Card className='rounded-xl border-emerald-950/10 bg-white shadow-xs dark:bg-card lg:col-span-7'>
            <CardHeader className='border-b border-emerald-950/10 px-4 py-3'>
              <CardTitle className='text-sm font-semibold text-emerald-950'>
                Información Tributaria y de Contacto
              </CardTitle>
            </CardHeader>
            <CardContent className='p-4'>
              {loading ? (
                <div className='py-8 text-center text-xs text-muted-foreground'>
                  Cargando datos de la empresa...
                </div>
              ) : (
                <form onSubmit={handleSave} className='space-y-4'>
                  <div className='grid grid-cols-1 gap-3 sm:grid-cols-2'>
                    <div className='space-y-1 sm:col-span-2'>
                      <Label className='text-xs font-semibold'>Razón Social</Label>
                      <Input
                        value={form.company_name}
                        disabled
                        className='h-9 bg-slate-50 font-semibold text-slate-800'
                      />
                    </div>

                    <div className='space-y-1'>
                      <Label className='flex items-center gap-1 text-xs font-semibold'>
                        <IconId className='h-3.5 w-3.5 text-emerald-700' />
                        NIT / Identificación Fiscal
                      </Label>
                      <Input
                        value={form.tax_id}
                        onChange={(e) => setForm((p) => ({ ...p, tax_id: e.target.value }))}
                        placeholder='Ej: 901.234.567-8'
                        className='h-9 bg-white text-xs'
                      />
                    </div>

                    <div className='space-y-1'>
                      <Label className='flex items-center gap-1 text-xs font-semibold'>
                        <IconPhone className='h-3.5 w-3.5 text-emerald-700' />
                        Teléfono Corporativo
                      </Label>
                      <Input
                        value={form.phone_no}
                        onChange={(e) => setForm((p) => ({ ...p, phone_no: e.target.value }))}
                        placeholder='Ej: +57 310 555 1234'
                        className='h-9 bg-white text-xs'
                      />
                    </div>

                    <div className='space-y-1'>
                      <Label className='flex items-center gap-1 text-xs font-semibold'>
                        <IconMail className='h-3.5 w-3.5 text-emerald-700' />
                        Correo Oficial de la Empresa
                      </Label>
                      <Input
                        type='email'
                        value={form.email}
                        onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                        placeholder='Ej: contacto@maniscastle.com'
                        className='h-9 bg-white text-xs'
                      />
                    </div>

                    <div className='space-y-1'>
                      <Label className='flex items-center gap-1 text-xs font-semibold'>
                        <IconWorld className='h-3.5 w-3.5 text-emerald-700' />
                        Sitio Web (opcional)
                      </Label>
                      <Input
                        value={form.website}
                        onChange={(e) => setForm((p) => ({ ...p, website: e.target.value }))}
                        placeholder='Ej: www.maniscastle.com'
                        className='h-9 bg-white text-xs'
                      />
                    </div>

                    <div className='space-y-1'>
                      <Label className='flex items-center gap-1 text-xs font-semibold'>
                        <IconGlobe className='h-3.5 w-3.5 text-emerald-700' />
                        País
                      </Label>
                      <Input
                        value={form.country}
                        onChange={(e) => setForm((p) => ({ ...p, country: e.target.value }))}
                        placeholder='Colombia'
                        className='h-9 bg-white text-xs'
                      />
                    </div>

                    <div className='space-y-1'>
                      <Label className='text-xs font-semibold'>Moneda Principal</Label>
                      <Input
                        value={form.default_currency || 'COP'}
                        disabled
                        className='h-9 bg-slate-50 text-xs font-semibold'
                      />
                    </div>
                  </div>

                  <div className='flex justify-end pt-2'>
                    <Button
                      type='submit'
                      size='sm'
                      disabled={saving}
                      className='h-9 w-full gap-1.5 bg-emerald-700 px-5 text-xs font-semibold text-white hover:bg-emerald-800 sm:w-auto'
                    >
                      <IconCheck className='h-4 w-4' />
                      {saving ? 'Guardando...' : 'Guardar Datos de la Empresa'}
                    </Button>
                  </div>
                </form>
              )}
            </CardContent>
          </Card>

          {/* Vista previa en vivo del membrete corporativo */}
          <Card className='rounded-xl border-emerald-950/10 bg-white shadow-xs dark:bg-card lg:col-span-5'>
            <CardHeader className='border-b border-emerald-950/10 px-4 py-3'>
              <CardTitle className='text-sm font-semibold text-emerald-950'>
                Vista Previa en Excel y PDF
              </CardTitle>
            </CardHeader>
            <CardContent className='space-y-3 p-4'>
              <p className='text-xs text-muted-foreground'>
                Así saldrá el membrete oficial en todos tus reportes descargables:
              </p>
              <div className='rounded-lg border-2 border-emerald-800/30 bg-white p-3.5'>
                <div className='flex items-center gap-3 border-b-2 border-emerald-800 pb-2.5'>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src='/logo-real.png'
                    alt="Mani's Castle"
                    className='h-11 w-auto object-contain'
                  />
                  <div className='min-w-0'>
                    <p className='truncate text-sm font-bold text-emerald-900'>
                      {(form.company_name || "Mani's Castle").toUpperCase()}
                    </p>
                    <p className='text-[11px] font-medium text-slate-600'>
                      NIT: {form.tax_id.trim() || 'Por registrar en Empresa'} · {form.country || 'Colombia'}
                    </p>
                  </div>
                </div>
                <div className='mt-2 space-y-0.5 text-[11px] text-slate-600'>
                  <p>
                    <strong>Tel:</strong> {form.phone_no.trim() || 'Sin registrar aún'}
                  </p>
                  <p>
                    <strong>Correo:</strong> {form.email.trim() || 'Sin registrar aún'}
                  </p>
                  {form.website.trim() && (
                    <p>
                      <strong>Web:</strong> {form.website.trim()}
                    </p>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </PageContainer>
  );
}
