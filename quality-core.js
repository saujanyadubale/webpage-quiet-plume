export async function decodeQuality(r,s,sha){
 if(!s||r.schema!=='spectral-evidence-quality-v1'||r.profile!=='legacy_RAD001_MASK001'||r.scene!==s.scene||r.product!==s.scene.replace('L1B_RAD','L2A_MASK'))throw Error('Different acquisition or unsupported product pairing.');
 if(r.test_only||JSON.stringify(r.shape)!==JSON.stringify(s.shape)||r.radiance_metadata_sha256!==s.radiance_metadata_sha256)throw Error('Source metadata or native grid mismatch.');
 if(!Number.isFinite(r.coordinate_probe_max_error_degrees)||r.coordinate_probe_max_error_degrees<0||r.coordinate_probe_max_error_degrees>1e-5)throw Error('Quality grid probes were not verified.');
 if(JSON.stringify(r.native_band_indices)!==JSON.stringify(s.quality_native_band_indices)||JSON.stringify(r.wavelength_nm)!==JSON.stringify(s.quality_wavelength_nm))throw Error('Quality mask screens different channels.');
 if(!/^[a-f0-9]{64}$/.test(r.source_file_sha256)||!/^[a-f0-9]{64}$/.test(r.reason_sha256)||typeof r.reason_u8_base64!=='string')throw Error('Incomplete quality provenance.');
 let decoded;try{decoded=atob(r.reason_u8_base64);}catch{throw Error('Invalid quality encoding.');}
 const bytes=Uint8Array.from(decoded,c=>c.charCodeAt(0));if(bytes.length!==s.shape[0]*s.shape[1]||await sha(bytes)!==r.reason_sha256)throw Error('Quality array size or SHA-256 failed.');
 const usable=bytes.reduce((n,v)=>n+(v===0),0);if(r.usable_pixels!==usable||r.total_pixels!==bytes.length)throw Error('Quality counts mismatch.');return {record:r,bytes,usable};
}
export function cutoutQuality(q,m,fullColumns){
 if(!q)return null;const keep=new Uint8Array(m.rows*m.columns);for(let r=0;r<m.rows;r++)for(let c=0;c<m.columns;c++)keep[r*m.columns+c]=q.bytes[(r+m.origin_row)*fullColumns+c+m.origin_column]===0?1:0;return keep;
}
