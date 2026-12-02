// Catálogo de métricas do Social: o servidor pede por ele e a tela rotula por ele.
// Base: documentação da Meta v27.0 (plans/PLANO_SOCIAL_INSIGHTS_DADOS_2026-12-02.md). Dado não informado fica null, nunca zero.
/** [chave, rótulo, como junta os dias: soma ou último, grupo] */
export const accountMetrics={
 Instagram:[
  ['followers','Seguidores','last','Público'],['follows','Novos seguidores','sum','Público'],['unfollows','Deixaram de seguir','sum','Público'],
  ['reach','Alcance','sum','Alcance'],['views','Visualizações','sum','Alcance'],['views_followers','Visualizações de seguidores','sum','Alcance'],['views_others','Visualizações de não seguidores','sum','Alcance'],
  ['profile_links_taps','Toques em contato e links','sum','Acessos'],
  ['accounts_engaged','Contas que interagiram','sum','Interações'],['total_interactions','Interações','sum','Interações'],['likes','Curtidas','sum','Interações'],['comments','Comentários','sum','Interações'],['saves','Salvamentos','sum','Interações'],['shares','Compartilhamentos','sum','Interações'],['reposts','Republicações','sum','Interações'],['replies','Respostas a stories','sum','Interações']],
 Facebook:[
  ['followers','Seguidores','last','Público'],
  ['page_total_media_view_unique','Pessoas alcançadas','sum','Alcance'],['page_media_view','Visualizações','sum','Alcance'],
  ['page_views_total','Visitas à Página','sum','Acessos'],
  ['page_post_engagements','Interações','sum','Interações']],
};
/** Pedidas juntas, com metric_type=total_value e período de um dia. */
export const instagramDaily=['reach','views','total_interactions','accounts_engaged','likes','comments','saves','shares','reposts','replies','profile_links_taps'];
export const facebookDaily=['page_media_view','page_total_media_view_unique','page_post_engagements','page_views_total'];
export const itemMetrics={
 FEED:[['reach','Alcance'],['views','Visualizações'],['likes','Curtidas'],['comments','Comentários'],['saved','Salvamentos'],['shares','Compartilhamentos'],['reposts','Republicações'],['total_interactions','Interações'],['profile_visits','Visitas ao perfil'],['follows','Seguidores gerados']],
 REELS:[['reach','Alcance'],['views','Visualizações'],['likes','Curtidas'],['comments','Comentários'],['saved','Salvamentos'],['shares','Compartilhamentos'],['reposts','Republicações'],['total_interactions','Interações'],['ig_reels_avg_watch_time','Tempo médio assistido'],['ig_reels_video_view_total_time','Tempo total assistido'],['reels_skip_rate','Taxa de pulos']],
 STORY:[['reach','Alcance'],['views','Visualizações'],['replies','Respostas'],['shares','Compartilhamentos'],['link_clicks','Toques em links'],['navigation','Navegação'],['profile_visits','Visitas ao perfil'],['follows','Seguidores gerados'],['total_interactions','Interações']],
 PAGE:[['post_total_media_view_unique','Pessoas alcançadas'],['post_media_view','Visualizações'],['post_clicks','Cliques'],['reactions','Reações'],['comments','Comentários'],['shares','Compartilhamentos']],
};
/** Vêm da própria lista de postagens da Página, não dos insights. */
export const pageCounts=['reactions','comments','shares'];
export const itemKindLabel={FEED:'Post',REELS:'Reels',STORY:'Story',PAGE:'Postagem'};
export function formatMetric(key,value){
 if(typeof value!=='number')return '—';
 if(key==='ig_reels_avg_watch_time'||key==='ig_reels_video_view_total_time'){const s=value/1000;return s>=3600?`${(s/3600).toFixed(1).replace('.',',')} h`:s>=60?`${Math.floor(s/60)} min ${Math.round(s%60)} s`:`${s.toFixed(1).replace('.',',')} s`;}
 if(key==='reels_skip_rate')return value.toLocaleString('pt-BR',{maximumFractionDigits:1})+'%';
 return value.toLocaleString('pt-BR');
}
