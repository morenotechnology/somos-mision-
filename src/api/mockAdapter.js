import { hasDirectoryChurch } from '../utils/churchAssignment';
import {
  badges,
  comentarios,
  compartidos,
  congregaciones,
  contentItems,
  coordinations,
  districts,
  globalMetrics,
  missions,
  perfiles,
  publicaciones,
  reacciones,
  regions,
  regionActivity,
  schemaMetrics,
  schemaTables,
  seguidores,
  users,
  weeklyActivity,
} from '../data/mockData';
import { ApiError } from './httpClient';
import { missionWeekStart } from '../utils/missionWeek';
import { officialChurches, directoryRow, foldChurch } from '../utils/churchCatalog';

const directoryExtra=[[-125306230350138,19,'IPUC Asturias','Cartagena','Bolívar']];
async function allChurches(){return [...await officialChurches(),...directoryExtra.map(directoryRow)];}
function proposal(p) {
  const text=(k,min,max)=>{const s=String(p?.[k]||'').trim();if(s.length<min||s.length>max)throw new ApiError('Revisa los datos de la iglesia.',400);return s;};
  if(!/^([1-9]|[12][0-9]|3[0-5])$/.test(String(p?.district))) throw new ApiError('Distrito inválido.',400);
  return {nombre:text('nombre',3,120),city:text('city',2,80),department:text('department',2,80),district:String(p.district),requestId:crypto.randomUUID(),status:'pending'};
}
import { referralXP } from '../utils/referral';

const delay = Number(import.meta.env.VITE_MOCK_LATENCY_MS || 120);

const clone = (value) => JSON.parse(JSON.stringify(value));
const wait = () => new Promise((resolve) => setTimeout(resolve, delay));
const DISTRICT_REGION_MAP = {
  1: 'r4',
  2: 'r1',
  3: 'r4',
  4: 'r1',
  5: 'r3',
  6: 'r3',
  7: 'r2',
  8: 'r2',
  9: 'r1',
  10: 'r1',
  11: 'r5',
  12: 'r3',
  13: 'r4',
  14: 'r4',
  15: 'r1',
  16: 'r3',
  17: 'r2',
  18: 'r2',
  19: 'r2',
  20: 'r3',
  21: 'r1',
  22: 'r1',
  23: 'r5',
  24: 'r2',
  25: 'r3',
  26: 'r5',
  27: 'r2',
  28: 'r1',
  29: 'r2',
  30: 'r4',
  31: 'r3',
  32: 'r3',
  33: 'r5',
  34: 'r2',
  35: 'r2',
};

const CONTENT_REGION_ALIASES = {
  r1: ['andina', 'andes', 'montaña', 'montañas', 'd2', 'd4', 'd9', 'd10', 'd15', 'd21', 'd22', 'd28'],
  r2: ['caribe', 'costa', 'costas', 'islas', 'd7', 'd8', 'd17', 'd18', 'd19', 'd24', 'd27', 'd29', 'd34', 'd35'],
  r3: ['pacífica', 'pacifica', 'selva', 'costa pacífica', 'd5', 'd6', 'd12', 'd16', 'd20', 'd25', 'd31', 'd32'],
  r4: ['orinoquía', 'orinoquia', 'llanos', 'd1', 'd3', 'd13', 'd14', 'd30'],
  r5: ['amazónica', 'amazonica', 'amazonía', 'amazonia', 'ribereñas', 'riberena', 'd11', 'd23', 'd26', 'd33'],
};

function regionFromDistrict(districtId = '') {
  const districtNumber = Number(String(districtId).replace(/\D/g, ''));
  return DISTRICT_REGION_MAP[districtNumber] || '';
}

const state = {
  comentarios: clone(comentarios),
  commentReactions: [],
  compartidos: clone(compartidos),
  congregaciones: clone(congregaciones),
  contentItems: clone(contentItems),
  currentUser: null,
  perfiles: clone(perfiles),
  publicaciones: clone(publicaciones),
  reacciones: clone(reacciones),
  seguidores: clone(seguidores),
  notifications: [],
  outreach: new Map(),
  users: clone(users),
};

function normalizeMockComment(row) {
  const userKey = row.user_id || row.usuario_id;
  const author = state.users.find((user) => String(user.schemaId || user.id) === String(userKey));
  const district = districts.find((item) => String(item.id) === String(author?.district));
  const badge = badges.find((item) => author?.badges?.includes(item.id));
  const level = Number(row.level || row.authorLevel || author?.level || 1);
  const districtName = row.districtName || row.authorDistrict || district?.name || author?.district || 'Sin distrito';
  const currentUserKey = String(state.currentUser?.schemaId || state.currentUser?.id || '');
  const commentReactions = state.commentReactions.filter((reaction) => (
    String(reaction.comment_id || reaction.commentId) === String(row.id)
    && (reaction.type || 'like') === 'like'
  ));

  return {
    id: String(row.id),
    publicationId: String(row.publication_id || row.post_id),
    userId: userKey,
    content: row.content || row.contenido || '',
    createdAt: row.createdAt || row.created_at,
    authorName: row.authorName || author?.name || 'Miembro de la red',
    authorAvatar: author?.photoUrl || row.authorAvatar || author?.avatar || '',
    authorColor: row.authorColor || author?.avatarColor || '#1A237E',
    level: Number.isFinite(level) && level > 0 ? level : 1,
    authorLevel: Number.isFinite(level) && level > 0 ? level : 1,
    districtName,
    authorDistrict: districtName,
    badgeName: row.badgeName || row.authorBadge || badge?.name || '',
    authorBadge: row.authorBadge || row.badgeName || badge?.name || '',
    parentCommentId: row.parent_comment_id || row.parentCommentId || null,
    likesCount: commentReactions.length,
    likedByMe: commentReactions.some((reaction) => String(reaction.user_id || reaction.userId) === currentUserKey),
  };
}

function searchRows(rows, params = {}) {
  let result = [...rows];
  if (params.q) {
    const q = String(params.q).toLowerCase();
    result = result.filter((item) => JSON.stringify(item).toLowerCase().includes(q));
  }
  if (params.role || params.rol) {
    const role = params.role || params.rol;
    result = result.filter((item) => item.role === role || item.rol === role);
  }
  if (params.format && params.format !== 'Todos') {
    result = result.filter((item) => item.format === params.format || item.tipo === params.format);
  }
  if (params.coordination) {
    result = result.filter((item) => item.coordination === params.coordination);
  }
  if (params.region) {
    const regionNeedle = String(params.region).toLowerCase();
    const aliases = CONTENT_REGION_ALIASES[params.region] || [];
    result = result.filter((item) => (
      item.region === params.region ||
      item.region_id === params.region ||
      JSON.stringify(item).toLowerCase().includes(regionNeedle) ||
      aliases.some((alias) => JSON.stringify(item).toLowerCase().includes(String(alias).toLowerCase()))
    ));
  }
  return result;
}

function getUser(payload = {}) {
  const role = payload.role || 'multiplicador';
  const roleMap = { admin: 'admin@misiones.org', pastor: 'maria@misiones.org', multiplicador: 'carlos@misiones.org' };
  return state.users.find((user) => user.email === payload.email) || state.users.find((user) => user.email === roleMap[role]) || state.users[0];
}

function normalizeSocialUsername(value = '') {
  const cleaned = String(value || '').trim().replace(/^@+/, '');
  return cleaned ? `@${cleaned}` : '';
}

function isProfileComplete(user = {}) {
  const hasChurchRole =
    typeof user.hasChurchRole === 'boolean'
      ? user.hasChurchRole
      : user.position
        ? true
        : null;
  const hasPosition = hasChurchRole === false || Boolean(String(user.position || '').trim());
  const hasSocial = Boolean(String(user.socialUsername || '').trim());
  return Boolean(user.profileComplete || (hasPosition && hasSocial));
}

function updateMockStreak(user) {
  if (!user) return;
  const today = new Date().toISOString().slice(0, 10);
  const lastDate = user.lastStreakDate;
  const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);

  if (lastDate === today) return;
  user.streak = lastDate === yesterday ? Number(user.streak || 0) + 1 : 1;
  user.lastStreakDate = today;
}

function calculateMockShareXp(content, payload = {}) {
  const base = Number(content?.xpReward || 50);
  const featuredBonus = content?.featured ? Math.ceil(base * 0.35) : 0;
  const latency = Number(payload.share_latency_ms || 0);
  const speedBonus = latency > 0 && latency <= 5000
    ? 25
    : latency > 0 && latency <= 15000
      ? 15
      : latency > 0 && latency <= 30000
        ? 8
        : 0;
  const verifiedBonus = payload.verification_status === 'verified' ? 10 : 0;
  return Math.max(base + featuredBonus + speedBonus + verifiedBonus, 0);
}

function getMockUserShareRows(user) {
  const userKey = String(user?.schemaId || user?.id || '');
  if (!userKey) return [];
  return state.compartidos.filter((item) => String(item.usuario_id || item.user_id || '') === userKey);
}

function getMockMissionProgress(mission, user) {
  const shares = getMockUserShareRows(user);
  const start = missionWeekStart().getTime();
  const progress = shares.filter((item) => {
    const time = new Date(item.created_at || 0).getTime();
    const publication = state.contentItems.find(post => String(post.id) === String(item.publicacion_id || item.publication_id));
    return Number.isFinite(time) && time >= start && time < start + 7 * 86400000 && publication?.coordination === mission.coordinationId;
  }).length;

  const cappedProgress = Math.min(Math.max(progress, 0), Number(mission.goal || 1));
  const status = cappedProgress >= Number(mission.goal || 1)
    ? 'completed'
    : cappedProgress > 0
      ? 'in_progress'
      : 'pending';

  return {
    ...mission,
    progress: cappedProgress,
    status,
  };
}

async function resolve(data) {
  await wait();
  return clone(data);
}

export function createMockApi() {
  return {
    health: () => resolve({ app: 'Somos Misión local mock', status: 'ok' }),
    directoryAdditions: () => resolve(directoryExtra),
    community: {
      getStats: () => resolve({ activeMultipliers: state.users.filter((user) => ['multiplicador','pastor'].includes(user.role) && user.active !== false).length }),
    },
    bootstrap: () => resolve({ badges, coordinations, districts, globalMetrics, regions, schemaMetrics }),
    schema: () => resolve(schemaTables),

    auth: {
      getSession: async () => resolve(state.currentUser ? { user: state.currentUser, session: { access_token: `local-mock-${state.currentUser.role}`, token_type: 'Bearer' } } : null),
      onAuthStateChange: () => ({ unsubscribe() {} }),
      logout: async () => { state.currentUser = null; return resolve(true); },
      login: async (payload) => {
        const user = getUser(payload);
        state.currentUser = user;
        const profile = state.perfiles.find((item) => item.id === user.schemaId || item.email === user.email);
        return resolve({ user, profile, session: { access_token: `local-mock-${user.role}`, token_type: 'Bearer' } });
      },
      register: async (payload) => {
        if (state.users.some(user => user.email?.toLowerCase() === payload.email?.trim().toLowerCase())) throw new ApiError('Ya existe una cuenta con ese correo.', 400);
        const role = 'multiplicador';
        const selectedCongregation = (await allChurches()).find(c=>c.id===payload.congregationId);
        const pending=!selectedCongregation && !payload.congregationId && payload.churchProposal ? proposal(payload.churchProposal) : null;
        if (!selectedCongregation && !pending) throw new ApiError('Selecciona una iglesia del directorio.',400);
        const user = {
          id: `u${state.users.length + 1}`,
          schemaId: crypto.randomUUID(),
          name: payload.name || payload.nombre_completo || 'Nuevo Multiplicador',
          email: payload.email,
          phone: payload.phone || '',
          role,
          canPublish: false,
          pastorStatus: payload.pastorRequested ? 'pending' : null,
          churchProposal:pending,
          region: selectedCongregation ? regionFromDistrict('d'+selectedCongregation.district) : null,
          district: selectedCongregation ? 'd'+selectedCongregation.district : null,
          congregation: selectedCongregation?.nombre || '',
          congregationId: selectedCongregation?.id || null,
          xp: 0,
          level: 1,
          streak: 0,
          shared: 0,
          missionsCompleted: 0,
          hasChurchRole: null,
          socialUsername: '',
          profileComplete: false,
          badges: ['b1'],
          avatar: 'NE',
          avatarColor: '#1A237E',
          joinedAt: new Date().toISOString().slice(0, 10),
          registeredAt: new Date().toISOString(),
          active: true,
        };
        state.users.push(user);
        const inviter = payload.referralCode && state.users.find(item => item.referralCode === payload.referralCode && item.active !== false);
        if (inviter) user.inviterId = inviter.id;
        state.currentUser = user;
        return resolve({ user, session: { access_token: `local-mock-${user.role}`, token_type: 'Bearer' }, needsEmailConfirmation: false, betaPosition: state.users.length, betaTotal: 500 });
      },
      resetPassword: async () => resolve(true),
      updatePassword: async () => resolve(true),
    },

    dashboard: {
      get: (params) => {
        const user = state.currentUser || getUser(params);
        return resolve({
          user,
          metrics: globalMetrics,
          schemaMetrics,
          weeklyActivity,
          regionActivity,
          missions: missions.map((mission) => getMockMissionProgress(mission, user)).filter((mission) => mission.type === 'weekly'),
          topUsers: [...state.users].sort((a, b) => b.xp - a.xp),
          regionalUsers: [...state.users].filter((item) => item.region === user.region).sort((a, b) => b.xp - a.xp),
          badges: badges.filter((badge) => user.badges?.includes(badge.id)),
        });
      },
    },

    hub: {
      list: (params) => resolve({ items: searchRows(state.contentItems, params), coordinations, schemaMetrics }),
    },

    ranking: {
      list: (params) => resolve(searchRows([...state.users].sort((a, b) => b.xp - a.xp), params)),
    },

    content: {
      list: (params) => resolve(searchRows(state.contentItems, params)),
      get: (id) => resolve(state.contentItems.find((item) => item.id === id)),
      share: (id, payload = {}) => {
        const content = state.contentItems.find((item) => item.id === id);
        const user = state.currentUser || getUser(payload);
        const network = payload.red_social || 'whatsapp';
        const userShareKey = String(user?.schemaId || user?.id || payload.usuario_id || payload.userId || '');
        const alreadyAwardedXp = state.compartidos.some((item) => (
          String(item.post_id) === String(id)
          && String(item.usuario_id || item.user_id || '') === userShareKey
          && Number(item.xp_awarded || 0) > 0
        ));
        const xp = alreadyAwardedXp ? 0 : calculateMockShareXp(content, payload);
        if (content) content.shares += 1;
        if (user && xp > 0) {
          user.xp = Number(user.xp || 0) + xp;
          user.level = Math.min(Math.floor(Number(user.xp || 0) / 500) + 1, 10);
          user.shared = Number(user.shared || 0) + 1;
          updateMockStreak(user);
        }
        const compartido = {
          id: crypto.randomUUID(),
          post_id: id,
          usuario_id: userShareKey,
          red_social: network,
          share_url: payload.share_url || content?.sourceUrl || '',
          verification_status: payload.verification_status || 'opened',
          verification_method: 'client_open_return',
          opened_at: new Date().toISOString(),
          verified_at: payload.verification_status === 'verified' ? new Date().toISOString() : null,
          share_latency_ms: payload.share_latency_ms || null,
          xp_awarded: xp,
          created_at: new Date().toISOString(),
        };
        state.compartidos.unshift(compartido);
        if (content && user?.inviterId && ['opened','verified'].includes(compartido.verification_status))
          user.firstSharedAt ||= compartido.created_at;
        if (content && user?.inviterId && !user.referralAwarded && ['opened','verified'].includes(compartido.verification_status)) {
          const inviter = state.users.find(item => item.id === user.inviterId && item.active !== false);
          if (inviter) {
            user.referralAwarded = true;
            user.creditedAt = compartido.created_at;
            inviter.confirmedReferrals = (inviter.confirmedReferrals || 0) + 1;
            inviter.xp += referralXP;
            inviter.level = Math.min(10, Math.floor(inviter.xp / 500) + 1);
          }
        }
        const sharedContentIds = [...new Set(getMockUserShareRows(user).map((item) => String(item.post_id)))];
        return resolve({
          content,
          compartido,
          user,
          share: { shared_id: compartido.id, xp_ganado: xp, verification_status: compartido.verification_status, streak_dias: user?.streak || 0 },
          sharedContentIds,
          completedMissionIds: [],
        });
      },
    },

    missions: {
      list: (params) => {
        const user = state.currentUser || getUser(params);
        return resolve(searchRows(missions.map((mission) => getMockMissionProgress(mission, user)), params));
      },
      complete: (id) => resolve({ mission: missions.find((mission) => mission.id === id), completed: true }),
    },

    admin: {
      reviewChurch: async(member,request,approve,existing=null)=>{
        if(state.currentUser?.role!=='admin'||state.currentUser.active===false) throw new ApiError('Solo superadmin.',403);
        const u=state.users.find(x=>x.id===member), p=u?.churchProposal;
        if(!p||p.status!=='pending'||p.requestId!==request||hasDirectoryChurch(u)) throw new ApiError('La solicitud ya cambió.',409);
        if(!approve){p.status='rejected';return resolve(null);}
        const all=await allChurches(), same=s=>foldChurch(s).replace(/^ipuc /,'');
        let c=existing ? all.find(x=>x.id===existing) : all.find(x=>String(x.district)===p.district && same(x.nombre)===same(p.nombre) && same(x.city)===same(p.city) && same(x.department)===same(p.department));
        if(!c && existing) throw new ApiError('Sede no válida.',400);
        if(!c){const row=[-300000000000000-directoryExtra.length,Number(p.district),p.nombre,p.city,p.department];directoryExtra.push(row);c=directoryRow(row);}
        Object.assign(u,{churchProposal:null,congregationId:c.id,congregation:c.nombre,district:'d'+c.district,region:regionFromDistrict('d'+c.district)});
        return resolve(c.id);
      },
      assignLegacyChurch: async (member,id) => {
        if(state.currentUser?.role!=='admin' || state.currentUser.active===false) throw new ApiError('Solo superadmin.',403);
        const u=state.users.find(x=>x.id===member), c=(await allChurches()).find(x=>x.id===id);
        if (!u || Number(u.congregationId)<0 || !c) throw new ApiError('No se puede asignar la sede.',409);
        Object.assign(u,{congregationId:c.id,congregation:c.nombre,district:'d'+c.district,region:regionFromDistrict('d'+c.district)});return resolve(true);
      },
      reviewPastor: (member,approve) => {
        if (state.currentUser?.role!=='admin' || state.currentUser.active===false) throw new ApiError('Solo superadmin.',403);
        const user=state.users.find(u=>u.id===member && u.pastorStatus==='pending' && u.role==='multiplicador' && u.active!==false);
        if (!user) throw new ApiError('La solicitud ya no está pendiente.',409);
        user.pastorStatus=approve?'approved':'rejected'; if(approve) user.role='pastor'; return resolve(true);
      },
      followup: (kind) => {
        if (state.currentUser?.role !== 'admin' || state.currentUser.active === false) throw new ApiError('Solo superadmin.',403);
        return resolve(kind === 'contacts' ? [...state.outreach.values()] : state.users.filter(u => u.inviterId).map(u => ({
          invitee_id:u.id, inviter_id:u.inviterId, registered_at:u.registeredAt || u.joinedAt, first_shared_at:u.firstSharedAt || null, credited_at:u.creditedAt || null,
        })));
      },
      whatsapp: (member, action) => {
        const actor = state.currentUser;
        if (actor?.role !== 'admin' || actor.active === false) throw new ApiError('Solo superadmin.',403);
        let row = state.outreach.get(member), mayOpen = false;
        if (action === 'open' && !row) {
          row = { member_id:member, opened_by:actor.id, opened_at:new Date().toISOString(), sent_at:null };
          state.outreach.set(member,row); mayOpen = true;
        } else if (action === 'resume') mayOpen = row?.opened_by === actor.id && !row.sent_at;
        else if (action === 'sent' || action === 'release') {
          if (row?.opened_by !== actor.id || (action === 'release' && row.sent_at)) throw new ApiError('No puedes modificar este contacto.',403);
          if (action === 'release') state.outreach.delete(member);
          else row.sent_at ||= new Date().toISOString();
        }
        return resolve({may_open:mayOpen, contact:state.outreach.get(member) || null});
      },
      exportDatabase: () => {
        if (state.currentUser?.role !== 'admin') throw new ApiError('Solo el superadmin puede exportar.', 403);
        return resolve({ usuarios: state.users, publicaciones: state.contentItems, misiones: missions });
      },
    },

    perfiles: {
      referral: () => {
        const member = state.currentUser;
        if (!member) throw new ApiError('Inicia sesión.', 401);
        member.referralCode ||= crypto.randomUUID();
        return resolve({ code: member.referralCode, confirmed: member.confirmedReferrals || 0 });
      },
      uploadPhoto: (id, blob) => {
        const member = state.currentUser;
        if (!member || member.id !== id) throw new ApiError('Solo puedes cambiar tu propia foto.', 403);
        if (member.photoUrl?.startsWith('blob:')) URL.revokeObjectURL(member.photoUrl);
        member.photoUrl = URL.createObjectURL(blob);
        return resolve(member.photoUrl);
      },
      list: (params = {}) => {
        const rows = [...state.users].sort((a, b) => (
          params.sort === 'registered_desc'
            ? new Date(b.joinedAt || 0) - new Date(a.joinedAt || 0)
            : Number(b.xp || 0) - Number(a.xp || 0)
        ));
        return resolve(searchRows(rows, params));
      },
      get: (id) => resolve(state.perfiles.find((profile) => profile.id === id)),
      update: async (id, payload, { onlyIfChurchPending = false } = {}) => {
        const church=payload.congregationId && (await allChurches()).find(c=>c.id===payload.congregationId);
        if (payload.congregationId && !church) throw new ApiError('Selecciona una iglesia del directorio.',400);
        const existing = state.users.find(u => u.id === id || u.schemaId === id);
        if(payload.churchProposal && (existing?.id!==state.currentUser?.id || hasDirectoryChurch(existing) || existing?.churchProposal?.status==='pending')) throw new ApiError('No se pudo proponer esa sede.',409);
        if (onlyIfChurchPending && hasDirectoryChurch(existing)) return resolve(existing);
        const index = state.perfiles.findIndex((profile) => profile.id === id);
        if (index >= 0) state.perfiles[index] = { ...state.perfiles[index], ...payload };
        const userIndex = state.users.findIndex((user) => user.schemaId === id || user.id === id);
        if (userIndex >= 0) {
          const hasCompletionPayload =
            Object.prototype.hasOwnProperty.call(payload, 'hasChurchRole') ||
            Object.prototype.hasOwnProperty.call(payload, 'socialUsername');
          const nextUser = {
            ...state.users[userIndex],
            ...(payload.churchProposal ? {churchProposal:proposal(payload.churchProposal)} : church ? {churchProposal:null} : {}),
            ...(payload.name ? { name: payload.name } : {}),
            ...(payload.phone ? { phone: payload.phone } : {}),
            ...(church ? { congregation: church.nombre, congregationId:church.id, district:'d'+church.district, region:regionFromDistrict('d'+church.district) } : {}),
            ...(payload.region ? { region: payload.region } : {}),
            ...(payload.district ? { district: payload.district } : {}),
            ...(hasCompletionPayload
              ? {
                  hasChurchRole: payload.hasChurchRole,
                  position: payload.hasChurchRole === false ? '' : String(payload.position || '').trim(),
                  socialUsername: normalizeSocialUsername(payload.socialUsername),
                }
              : {}),
          };
          nextUser.profileComplete = isProfileComplete(nextUser);
          state.users[userIndex] = nextUser;
          if (state.currentUser?.id === nextUser.id || state.currentUser?.schemaId === nextUser.schemaId) {
            state.currentUser = nextUser;
          }
          return resolve(nextUser);
        }
        return resolve(state.perfiles[index]);
      },
    },

    congregaciones: {
      list: (params) => resolve(searchRows(state.congregaciones, params)),
      get: (id) => resolve(state.congregaciones.find((item) => String(item.id) === String(id))),
    },

    publicaciones: {
      list: (params) => resolve(searchRows(state.publicaciones, params)),
      create: (payload) => {
        const currentUser = state.currentUser || state.users.find((user) => user.role === 'admin');
        if (!(currentUser?.canPublish || currentUser?.role === 'admin')) {
          throw new ApiError('Solo los Pastor/Directivo con llave editorial pueden crear publicaciones oficiales.', 403);
        }
        const createdAt = new Date().toISOString();
        const id = `cnt${state.contentItems.length + 1}`;
        const coordination = coordinations.find((item) => item.id === payload.coordination_id);
        const contentItem = {
          id,
          title: payload.title,
          description: payload.description,
          category: payload.category || 'Link social',
          coordination: payload.coordination_id || '',
          coordinationName: coordination?.name || '',
          format: payload.format || 'imagen',
          featured: Boolean(payload.featured),
          xpReward: payload.xp_reward || 50,
          shares: 0,
          likes: 0,
          createdAt,
          copyText: payload.copy_text || `${payload.title}\n\n${payload.source_url || ''}`.trim(),
          imageUrl: payload.media_url || '/hero-map.png',
          sourceUrl: payload.source_url || '',
          facebookUrl: payload.facebook_url || '',
          instagramUrl: payload.instagram_url || '',
          sourcePlatform: payload.source_platform || 'manual',
          imageGradient: 'from-[#1A237E] to-[#5C1800]',
        };
        const publication = {
          id: state.publicaciones.length + 1,
          author_profile_id: null,
          coordination_id: payload.coordination_id || null,
          title: contentItem.title,
          description: contentItem.description,
          category: contentItem.category,
          format: contentItem.format,
          featured: contentItem.featured,
          xp_reward: contentItem.xpReward,
          shares_count: 0,
          likes_count: 0,
          copy_text: contentItem.copyText,
          media_url: contentItem.imageUrl,
          source_url: contentItem.sourceUrl,
          facebook_url: contentItem.facebookUrl,
          instagram_url: contentItem.instagramUrl,
          source_platform: contentItem.sourcePlatform,
          active: true,
          is_official: true,
          created_at: createdAt,
          published_at: createdAt,
        };
        state.contentItems.unshift(contentItem);
        state.publicaciones.unshift(publication);
        return resolve(contentItem);
      },
      update: (id, payload) => {
        const currentUser = state.currentUser || state.users.find((user) => user.role === 'admin');
        if (!(currentUser?.canPublish || currentUser?.role === 'admin')) {
          throw new ApiError('Solo los administradores o Pastor/Directivo editorial pueden editar publicaciones oficiales.', 403);
        }
        const contentIndex = state.contentItems.findIndex((item) => String(item.id) === String(id));
        if (contentIndex < 0) throw new ApiError('Publicación no encontrada', 404);

        const coordination = coordinations.find((item) => item.id === payload.coordination_id);
        const previous = state.contentItems[contentIndex];
        const updated = {
          ...previous,
          title: payload.title,
          description: payload.description,
          category: payload.category || previous.category,
          coordination: payload.coordination_id || '',
          coordinationName: coordination?.name || '',
          format: payload.format || previous.format,
          featured: Boolean(payload.featured),
          xpReward: payload.xp_reward || previous.xpReward || 50,
          copyText: payload.copy_text || previous.copyText,
          imageUrl: payload.media_url || previous.imageUrl || '/hero-map.png',
          sourceUrl: payload.source_url || '',
          facebookUrl: payload.facebook_url || '',
          instagramUrl: payload.instagram_url || '',
          sourcePlatform: payload.source_platform || 'manual',
        };

        state.contentItems[contentIndex] = updated;
        const publicationIndex = state.publicaciones.findIndex((item) => (
          String(item.id) === String(id) || String(`cnt${item.id}`) === String(id)
        ));
        if (publicationIndex >= 0) {
          state.publicaciones[publicationIndex] = {
            ...state.publicaciones[publicationIndex],
            coordination_id: updated.coordination || null,
            title: updated.title,
            description: updated.description,
            category: updated.category,
            format: updated.format,
            featured: updated.featured,
            xp_reward: updated.xpReward,
            copy_text: updated.copyText,
            media_url: updated.imageUrl,
            source_url: updated.sourceUrl,
            facebook_url: updated.facebookUrl,
            instagram_url: updated.instagramUrl,
            source_platform: updated.sourcePlatform,
          };
        }

        return resolve(updated);
      },
      delete: (id) => {
        const currentUser = state.currentUser || state.users.find((user) => user.role === 'admin');
        if (!(currentUser?.canPublish || currentUser?.role === 'admin')) {
          throw new ApiError('Solo los editores pueden eliminar publicaciones oficiales.', 403);
        }

        const publicationIndex = state.publicaciones.findIndex((item) => (
          String(item.id) === String(id) || String(`cnt${item.id}`).toLowerCase() === String(id).toLowerCase()
        ));
        const contentIndex = state.contentItems.findIndex((item) => (
          String(item.id) === String(id) || String(`cnt${item.id}`).toLowerCase() === String(id).toLowerCase()
        ));
        if (publicationIndex < 0 && contentIndex < 0) throw new ApiError('Publicación no encontrada', 404);

        if (publicationIndex >= 0) state.publicaciones.splice(publicationIndex, 1);
        if (contentIndex >= 0) state.contentItems.splice(contentIndex, 1);
        return resolve({ id: String(id), deleted: true });
      },
    },

    notifications: {
      list: (params = {}) => {
        const userKey = String(state.currentUser?.schemaId || state.currentUser?.id || '');
        const rows = state.notifications.filter((item) => !item.recipientId || String(item.recipientId) === userKey);
        return resolve(rows.slice(0, Number(params.limit) || 12));
      },
    },

    social: {
      comentarios: (params = {}) => resolve(searchRows(state.comentarios, params).filter((row) => (
        !params.publication_id || String(row.post_id || row.publication_id) === String(params.publication_id)
      )).slice(Number(params.offset || 0), params.limit ? Number(params.offset || 0) + Number(params.limit) : undefined).map(normalizeMockComment)),
      compartidos: (params) => resolve(searchRows(state.compartidos, params)),
      reacciones: (params) => resolve(searchRows(state.reacciones, params)),
      seguidores: (params) => resolve(searchRows(state.seguidores, params)),
      resumen: (params = {}) => {
        const userKey = String(state.currentUser?.schemaId || state.currentUser?.id || '');
        const ids = [...new Set((params.publicationIds || []).map(String))];
        return resolve(ids.reduce((result, publicationId) => {
          const rows = state.reacciones.filter((row) => String(row.post_id || row.publication_id) === publicationId);
          result[publicationId] = {
            commentsCount: state.comentarios.filter((row) => String(row.post_id || row.publication_id) === publicationId).length,
            likedByMe: rows.some((row) => String(row.usuario_id || row.user_id) === userKey && (row.tipo || row.type || 'like') === 'like'),
          };
          return result;
        }, {}));
      },
      toggleReaction: (publicationId, type = 'like') => {
        const userKey = String(state.currentUser?.schemaId || state.currentUser?.id || '');
        if (!userKey) throw new ApiError('Inicia sesión para reaccionar', 401);
        const index = state.reacciones.findIndex((row) => (
          String(row.post_id || row.publication_id) === String(publicationId)
          && String(row.usuario_id || row.user_id) === userKey
          && (row.tipo || row.type || 'like') === type
        ));
        const active = index < 0;
        if (active) {
          state.reacciones.unshift({ id: crypto.randomUUID(), post_id: publicationId, usuario_id: userKey, tipo: type, created_at: new Date().toISOString() });
        } else {
          state.reacciones.splice(index, 1);
        }
        const likesCount = state.reacciones.filter((row) => String(row.post_id || row.publication_id) === String(publicationId) && (row.tipo || row.type || 'like') === 'like').length;
        const content = state.contentItems.find((item) => String(item.id) === String(publicationId) || String(`cnt${item.id}`) === String(publicationId));
        if (content) content.likes = likesCount;
        return resolve({ active, likesCount });
      },
      toggleCommentReaction: (commentId, type = 'like') => {
        const userKey = String(state.currentUser?.schemaId || state.currentUser?.id || '');
        if (!userKey) throw new ApiError('Inicia sesión para reaccionar', 401);
        const index = state.commentReactions.findIndex((row) => (
          String(row.comment_id || row.commentId) === String(commentId)
          && String(row.user_id || row.userId) === userKey
          && (row.type || 'like') === type
        ));
        const active = index < 0;
        if (active) {
          state.commentReactions.unshift({ id: crypto.randomUUID(), comment_id: commentId, user_id: userKey, type, created_at: new Date().toISOString() });
          const comment = state.comentarios.find((row) => String(row.id) === String(commentId));
          const authorKey = String(comment?.usuario_id || comment?.user_id || '');
          if (comment && authorKey && authorKey !== userKey) {
            const contentItem = state.contentItems.find((item) => String(item.id) === String(comment.post_id || comment.publication_id));
            const actor = state.users.find((user) => String(user.schemaId || user.id) === userKey);
            state.notifications.unshift({
              id: crypto.randomUUID(),
              recipientId: authorKey,
              actorName: actor?.name || 'Alguien de la red',
              type: 'comment_like',
              createdAt: new Date().toISOString(),
              read: false,
              icon: 'heart',
              color: '#E91E63',
              title: `${actor?.name || 'Alguien de la red'} indicó que le gusta tu comentario`,
              desc: `En "${contentItem?.title || 'una publicación'}"`,
            });
          }
        } else {
          state.commentReactions.splice(index, 1);
        }
        const likesCount = state.commentReactions.filter((row) => (
          String(row.comment_id || row.commentId) === String(commentId) && (row.type || 'like') === 'like'
        )).length;
        return resolve({ active, likesCount });
      },
      agregarComentario: (publicationId, content, parentCommentId = null) => {
        const userKey = String(state.currentUser?.schemaId || state.currentUser?.id || '');
        const cleanContent = String(content || '').trim();
        if (!userKey) throw new ApiError('Inicia sesión para comentar', 401);
        if (!cleanContent) throw new ApiError('Escribe un comentario antes de publicarlo', 400);
        const comment = { id: crypto.randomUUID(), post_id: publicationId, usuario_id: userKey, parent_comment_id: parentCommentId || null, contenido: cleanContent, created_at: new Date().toISOString() };
        state.comentarios.unshift(comment);
        const parent = parentCommentId
          ? state.comentarios.find((row) => String(row.id) === String(parentCommentId))
          : null;
        const parentAuthorKey = String(parent?.usuario_id || parent?.user_id || '');
        if (parent && parentAuthorKey && parentAuthorKey !== userKey) {
          const contentItem = state.contentItems.find((item) => String(item.id) === String(publicationId));
          const actor = state.users.find((user) => String(user.schemaId || user.id) === userKey);
          state.notifications.unshift({
            id: crypto.randomUUID(),
            recipientId: parentAuthorKey,
            actorName: actor?.name || 'Alguien de la red',
            type: 'comment_reply',
            createdAt: new Date().toISOString(),
            read: false,
            icon: 'message',
            color: '#1A237E',
            title: `${actor?.name || 'Alguien de la red'} respondió a tu comentario`,
            desc: `En "${contentItem?.title || 'una publicación'}"`,
          });
        }
        return resolve(normalizeMockComment(comment));
      },
      eliminarComentario: (commentId) => {
        const userKey = String(state.currentUser?.schemaId || state.currentUser?.id || '');
        const index = state.comentarios.findIndex((row) => String(row.id) === String(commentId));
        if (index < 0) throw new ApiError('Comentario no encontrado', 404);
        const comment = state.comentarios[index];
        if (String(comment.usuario_id || comment.user_id) !== userKey && state.currentUser?.role !== 'admin' && !state.currentUser?.canPublish) {
          throw new ApiError('No tienes permiso para eliminar este comentario', 403);
        }
        const removedIds = new Set([String(commentId)]);
        state.comentarios.forEach((row) => {
          if (String(row.parent_comment_id || row.parentCommentId || '') === String(commentId)) removedIds.add(String(row.id));
        });
        state.comentarios = state.comentarios.filter((row) => !removedIds.has(String(row.id)));
        state.commentReactions = state.commentReactions.filter((row) => !removedIds.has(String(row.comment_id || row.commentId)));
        return resolve({ id: String(commentId), deleted: true });
      },
    },
  };
}
