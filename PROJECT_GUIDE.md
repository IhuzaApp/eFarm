# 🐾 PetConnect: Pet Marketplace & Management Platform

A modern, full-featured pet marketplace and lifetime pet management platform built with Next.js, TypeScript, Tailwind CSS, and React.

## ✨ Features

### 🛒 Marketplace
- Browse and search pets by type, breed, age, price, and location
- Filter for adoptions or purchases
- Verified seller badges and ratings
- Detailed pet listings with photos and descriptions
- Pet health documentation visibility

### 👤 Pet Management
- Lifetime pet profiles with medical records
- Vaccination tracking and reminders
- Veterinary visit history
- Medication tracking
- Ownership history with verified transfers
- Microchip registration

### 👥 Community
- Direct messaging between buyers and sellers
- Seller verification system
- Review and rating system
- Veterinarian network integration

### 🔒 Trust & Safety
- Verified sellers and breeders
- Safe pet delivery coordination
- Ownership transfer documentation
- Medical record access control
- Privacy-first location display (approximate only)

## 🏗️ Technology Stack

### Frontend
- **Framework**: Next.js 16.5+ with App Router
- **Language**: TypeScript
- **Styling**: Tailwind CSS 4.3+
- **Icons**: Lucide React
- **State Management**: Zustand (ready to integrate)
- **Forms**: React Hook Form + Zod (ready to integrate)
- **Components**: shadcn/ui compatible

### Backend (Phase 4)
- **Framework**: NestJS
- **Database**: PostgreSQL
- **ORM**: Prisma
- **Authentication**: Auth.js or dedicated provider
- **Storage**: Azure Blob Storage

### DevOps & Deployment
- **CI/CD**: Azure DevOps
- **Hosting**: Azure App Service

## 📁 Project Structure

```
petconnect/
├── src/
│   ├── app/
│   │   ├── layout.tsx              # Root layout with navbar/footer
│   │   ├── page.tsx                # Homepage
│   │   ├── globals.css             # Global styles & design system
│   │   ├── marketplace/            # Marketplace routes
│   │   ├── pets/                   # Pet detail pages
│   │   ├── dashboard/              # User dashboard routes
│   │   ├── seller/                 # Seller dashboard
│   │   ├── admin/                  # Admin panel
│   │   └── auth/                   # Authentication pages
│   │
│   ├── components/
│   │   ├── layout/
│   │   │   ├── Navbar.tsx
│   │   │   └── Footer.tsx
│   │   ├── homepage/
│   │   │   ├── Hero.tsx
│   │   │   ├── Features.tsx
│   │   │   ├── FeaturedPets.tsx
│   │   │   └── HowItWorks.tsx
│   │   ├── marketplace/
│   │   │   ├── PetCard.tsx
│   │   │   ├── PetGrid.tsx
│   │   │   ├── SearchFilters.tsx
│   │   │   ├── CategoryGrid.tsx
│   │   │   └── PetDetails.tsx
│   │   ├── dashboard/
│   │   │   ├── PetProfile.tsx
│   │   │   ├── MedicalRecords.tsx
│   │   │   ├── VaccinationTracker.tsx
│   │   │   └── OwnershipHistory.tsx
│   │   └── ui/
│   │       ├── Button.tsx
│   │       ├── Card.tsx
│   │       └── ... (shadcn/ui components)
│   │
│   ├── lib/
│   │   ├── utils.ts
│   │   ├── validations/
│   │   └── hooks/
│   │
│   ├── types/
│   │   ├── pets.ts
│   │   ├── users.ts
│   │   └── orders.ts
│   │
│   └── data/
│       └── mockPets.ts             # Mock data for development
│
├── public/                          # Static assets
├── package.json
├── tsconfig.json
├── tailwind.config.ts              # (For Tailwind v3 compatibility)
├── next.config.ts
└── README.md
```

## 🎨 Design System

### Colors
- **Primary**: Emerald Green (#22c55e) - Trust, growth, nature
- **Accent**: Soft Orange (#ea8c55) - Energy, warmth, attention
- **Neutral**: Warm White & Gray (Coolors palette) - Clean, professional
- **Semantic**: Success (#22c55e), Warning (#eab308), Error (#ef4444), Info (#3b82f6)

### Typography
- **Font**: Inter (system-ui fallback)
- **Display**: Bold, clear hierarchy
- **Body**: Clean, readable, 16px base

### Components
- **Cards**: Rounded corners (8-12px), subtle shadows
- **Buttons**: Primary (Emerald), Secondary (Ghost), Accent (Orange)
- **Forms**: Clean inputs with focus states
- **Icons**: Lucide React (24-32px)

## 🚀 Getting Started

### Prerequisites
- Node.js 20+ and npm 11+
- Git

### Installation

```bash
# Clone the repository
git clone <repository-url>
cd petconnect

# Install dependencies
npm install

# Run development server
npm run dev
```

The application will be available at `http://localhost:3000`

### Available Scripts

```bash
# Development
npm run dev           # Start dev server with hot reload

# Production
npm run build         # Build for production
npm start            # Start production server

# Quality
npm run lint         # Run ESLint
npm run type-check   # Run TypeScript check
```

## 📱 Pages & Routes

### Public Pages
- `/` - Homepage with featured pets and categories
- `/marketplace` - Browse all pets with filters
- `/pets/[id]` - Individual pet listing details
- `/login` - User login
- `/register` - User registration

### User Dashboard
- `/dashboard` - Dashboard home
- `/dashboard/my-pets` - Manage owned pets
- `/dashboard/my-pets/[id]` - Individual pet profile
- `/dashboard/medical-records` - Medical history view
- `/dashboard/orders` - Purchase and adoption requests
- `/dashboard/messages` - Direct messaging

### Seller Dashboard
- `/seller/dashboard` - Seller home
- `/seller/listings` - Manage pet listings
- `/seller/analytics` - Sales analytics

### Admin Panel
- `/admin` - Admin dashboard
- `/admin/sellers` - Seller verification
- `/admin/listings` - Listing moderation
- `/admin/users` - User management

## 🔄 Development Phases

### ✅ Phase 1: Frontend Foundation (Current)
- [x] Next.js setup with TypeScript
- [x] Tailwind CSS configuration
- [x] Design system implementation
- [x] Homepage with hero section
- [x] Responsive navigation
- [x] Pet card components
- [x] Mock data setup
- [x] Featured pets section
- [x] How it works section
- [ ] Responsive mobile optimization (in progress)

### 📋 Phase 2: Marketplace
- [ ] Pet search and advanced filters
- [ ] Detailed pet pages
- [ ] Seller profiles
- [ ] Favorites system
- [ ] Purchase request flow
- [ ] Adoption request flow

### 👨‍⚕️ Phase 3: Pet Management
- [ ] User authentication UI
- [ ] Pet profile management
- [ ] Medical records interface
- [ ] Vaccination tracker
- [ ] Ownership history
- [ ] Veterinarian directory

### 🔧 Phase 4: Backend Integration
- [ ] NestJS API setup
- [ ] PostgreSQL/Prisma integration
- [ ] Authentication system
- [ ] Image upload service
- [ ] Seller verification workflow

### 💳 Phase 5: Transactions & Deployment
- [ ] Payment integration
- [ ] Messaging system
- [ ] Notifications
- [ ] Pet delivery coordination
- [ ] CI/CD pipelines
- [ ] Azure deployment

## 🎯 Key Design Decisions

1. **Option 3 Approach**: DoorDash marketplace functionality + Airbnb-quality visuals + dedicated pet management
2. **Mock Data First**: Develop UI with realistic mock data before backend integration
3. **Responsive Design**: Mobile-first approach with desktop enhancements
4. **Privacy-First**: Approximate locations shown publicly, full addresses private
5. **Trust Signals**: Verified seller badges, ratings, and medical records

## 📝 Component Development Guidelines

### Creating New Components

1. **Location**: Place in appropriate `src/components/` subdirectory
2. **Naming**: Use PascalCase (e.g., `PetCard.tsx`)
3. **Exports**: Use default exports for page components
4. **TypeScript**: Always define prop interfaces
5. **Styling**: Use Tailwind CSS classes
6. **Icons**: Use Lucide React for consistency

### Example Component:

```typescript
interface MyComponentProps {
  title: string;
  items: string[];
  onSelect?: (item: string) => void;
}

export default function MyComponent({
  title,
  items,
  onSelect,
}: MyComponentProps) {
  return (
    <div className="bg-white rounded-lg p-6 shadow-md">
      <h2 className="text-2xl font-bold text-primary-700">{title}</h2>
      {/* Component content */}
    </div>
  );
}
```

## 🤝 Contributing

1. Create a feature branch: `git checkout -b feature/feature-name`
2. Commit changes: `git commit -m 'feat: add new feature'`
3. Push branch: `git push origin feature/feature-name`
4. Create a pull request

## 📄 License

MIT License - See LICENSE file for details

## 🎓 Resources

- [Next.js Documentation](https://nextjs.org/docs)
- [Tailwind CSS Documentation](https://tailwindcss.com/docs)
- [TypeScript Handbook](https://www.typescriptlang.org/docs)
- [React Documentation](https://react.dev)

## 📞 Support

For questions or issues:
- 📧 Email: hello@petconnect.app
- 🐛 GitHub Issues: [Create an issue](https://github.com/petconnect/petconnect/issues)

---

**Made with ❤️ for pet lovers** 🐾
