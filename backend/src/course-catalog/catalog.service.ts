import {
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
  Optional,
  OnModuleInit,
} from '@nestjs/common';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  CatalogDataset,
  CatalogQuery,
  parseCatalog,
  publicCourse,
  searchCatalog,
} from './catalog.rules';
import { PrismaService } from '../prisma/prisma.service';
import { readStoredCatalog } from './catalog-store';
import { readCurrentCurricula } from '../curricula/curriculum.store';
import { mergeCurriculaCatalog } from '../curricula/curriculum.rules';
import {
  publicTechnologies,
  validateApproved,
  type ApprovedMapping,
} from './technology-review';

@Injectable()
export class CatalogService implements OnModuleInit {
  private technologies: ApprovedMapping = { version: 1, relationships: [] };
  private data: CatalogDataset | null;
  constructor(@Optional() private readonly prisma?: PrismaService) {
    try {
      this.technologies = validateApproved(
        JSON.parse(
          readFileSync(
            process.env.COURSE_TECHNOLOGIES_FILE ??
              resolve(
                __dirname,
                '../../../data/course-technologies.approved.json',
              ),
            'utf8',
          ),
        ),
      );
    } catch {
      // Fail closed for optional tags without hiding course summaries or other modules.
      this.technologies = { version: 1, relationships: [] };
    }
    try {
      this.data = parseCatalog(
        JSON.parse(
          readFileSync(
            process.env.COURSE_CATALOG_FILE ??
              resolve(__dirname, '../../../data/course-catalog.json'),
            'utf8',
          ),
        ),
      );
    } catch {
      // Fail closed for this module while keeping unrelated application modules available.
      this.data = null;
    }
  }
  async onModuleInit() {
    if (process.env.COURSE_CATALOG_FILE || !this.prisma) return;
    try {
      this.data = (await readStoredCatalog(this.prisma)) ?? this.data;
      if (this.data)
        this.data = mergeCurriculaCatalog(
          this.data,
          (await readCurrentCurricula(this.prisma)).map((v) => v.document),
        );
    } catch {
      this.data = null;
    }
  }
  private dataset() {
    if (!this.data)
      throw new ServiceUnavailableException(
        'Danh mục môn học tạm thời chưa sẵn sàng. Vui lòng thử lại sau.',
      );
    return this.data;
  }
  options(profile: unknown) {
    const data = this.dataset();
    const p =
      profile && typeof profile === 'object'
        ? (profile as Record<string, unknown>)
        : {};
    const matches = data.programs.filter((v) =>
      p.version === 2
        ? v.id === p.programId
        : v.major === p.major && v.curriculumVersion === p.curriculumVersion,
    );
    return {
      programs: data.programs.map(
        ({ id, major, curriculumVersion, knowledgeGroups }) => ({
          id,
          major,
          curriculumVersion,
          knowledgeGroups,
        }),
      ),
      recommendedProgramId: matches.length === 1 ? matches[0]!.id : null,
    };
  }
  search(query: CatalogQuery) {
    const result = searchCatalog(this.dataset(), query);
    return {
      ...result,
      items: result.items.map((course) => this.withTechnologies(course)),
    };
  }
  private withTechnologies(course: ReturnType<typeof publicCourse>) {
    return {
      ...course,
      technologies: publicTechnologies(
        course.code,
        course.description,
        this.technologies,
      ),
    };
  }
  curriculum(programId: string) {
    return this.dataset()
      .courses.filter((c) =>
        c.classifications.some((v) => v.programId === programId),
      )
      .map(publicCourse)
      .sort((a, b) => a.code.localeCompare(b.code));
  }
  detail(code: string) {
    const course = this.dataset().courses.find(
      (c) => c.code === code.toUpperCase(),
    );
    if (!course)
      throw new NotFoundException('Không tìm thấy môn học trong danh mục.');
    return this.withTechnologies(publicCourse(course));
  }
}
