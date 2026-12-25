import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { CreateUserDto } from 'src/users/dto/create-user.dto';
import { UsersService } from 'src/users/users.service';
import * as bcrypt from 'bcryptjs';

@Injectable()
export class AuthService {
  constructor(
    private usersService: UsersService,
    private jwtService: JwtService,
  ) {}

  async register(createUserDto: CreateUserDto) {
    const payload = await this.usersService.create(createUserDto);

    return { access_token: await this.jwtService.signAsync(payload) };
  }

  async login(email: string, password: string) {
    const foundUser = await this.usersService.findOneByEmail(
      email.toLowerCase().trim(),
    );

    if (!foundUser) {
      throw new NotFoundException('No users found with this email');
    }

    if (!foundUser.password)
      throw new BadRequestException('This account uses Google Sign-In.');

    const isPasswordValid = await bcrypt.compare(password, foundUser.password);

    if (!isPasswordValid) {
      throw new BadRequestException('Wrong password');
    }

    const payload = {
      userId: foundUser.userId,
      firstName: foundUser.firstName,
      lastName: foundUser.lastName,
      email,
      role: foundUser.role,
    };
    return { access_token: await this.jwtService.signAsync(payload) };
  }
}
