import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';

export const routes: Routes = [
  // Autenticação (layout em branco) — casada antes dos shells de layout
  {
    path: 'login',
    loadComponent: () => import('./pages/public/login.component').then((m) => m.LoginPageComponent),
  },
  {
    path: 'registro',
    loadComponent: () => import('./pages/public/register.component').then((m) => m.RegisterPageComponent),
  },

  // Área de moderação (guardada, layout com sidebar)
  {
    path: 'app',
    canActivate: [authGuard],
    loadComponent: () => import('./components/layout/app-layout.component').then((m) => m.AppLayoutComponent),
    children: [
      {
        path: '',
        pathMatch: 'full',
        loadComponent: () => import('./pages/app/dashboard.component').then((m) => m.DashboardPageComponent),
      },
      {
        path: 'topicos',
        loadComponent: () => import('./pages/app/topics.component').then((m) => m.TopicsPageComponent),
      },
      {
        path: 'topicos/:id',
        loadComponent: () => import('./pages/app/topic-detail.component').then((m) => m.TopicDetailPageComponent),
      },
      {
        path: 'denuncias',
        loadComponent: () => import('./pages/app/reports.component').then((m) => m.ReportsPageComponent),
      },
      {
        path: 'categorias',
        loadComponent: () => import('./pages/app/categories.component').then((m) => m.CategoriesPageComponent),
      },
      {
        path: 'membros',
        loadComponent: () => import('./pages/app/members.component').then((m) => m.MembersPageComponent),
      },
      {
        path: 'configuracoes',
        loadComponent: () => import('./pages/app/settings.component').then((m) => m.SettingsPageComponent),
      },
    ],
  },

  // Fórum público (navbar + footer)
  {
    path: '',
    loadComponent: () => import('./components/layout/public-layout.component').then((m) => m.PublicLayoutComponent),
    children: [
      {
        path: '',
        pathMatch: 'full',
        loadComponent: () => import('./pages/public/home.component').then((m) => m.HomePageComponent),
      },
      {
        path: 'categoria/:slug',
        loadComponent: () => import('./pages/public/category.component').then((m) => m.CategoryPageComponent),
      },
      {
        path: 'topico/:slug',
        loadComponent: () => import('./pages/public/topic.component').then((m) => m.TopicPageComponent),
      },
      {
        path: 'membro/:slug',
        loadComponent: () => import('./pages/public/member.component').then((m) => m.MemberPageComponent),
      },
      {
        path: 'busca',
        loadComponent: () => import('./pages/public/search.component').then((m) => m.SearchPageComponent),
      },
      {
        path: 'regras',
        loadComponent: () => import('./pages/public/rules.component').then((m) => m.RulesPageComponent),
      },
    ],
  },

  // 404
  { path: '**', loadComponent: () => import('./pages/app/not-found.component').then((m) => m.NotFoundPageComponent) },
];
